// Claude, Cycle 7 cross-audit. A hostile athlete, to test the safety barriers on load and rep advice.
// Compare-only: invented athletes, changes no programme, not imported by the app.
//
// Each invented athlete follows a programme for 12 weeks through the app's OWN record functions, badly:
// they miss sessions, turn up amber or red, stop early for pain or time, fail sets, log uneven weights, ignore the
// advice some of the time, and some change their plan part-way. Before every lift the app is asked for its advice.
//
// Every time the app gives a number, separate code written here goes back through the records and checks that the
// number was earned:
//   - today is green and not a recovery week;
//   - the record it is based on exists, is in the same plan and phase, was completed green at the normal dose, is the
//     same prescription, is no more than 14 days old, and every set in it was done at one weight;
//   - a load increase needs every set at the top of the range with the reserve asked for; a rep increase needs every
//     set in the range with the reserve asked for;
//   - nothing went wrong in between: no scheduled session with this lift missing, reduced, stopped or failed;
//   - the step itself is small: a load increase of 5% at most, a trial of 10% (15% only under 50 kg and 2.5 kg);
//     a rep target never above the range (two above, for a same-weight bridge), never more than two above what was done;
//   - advice that is not an increase never changes the weight;
//   - an exact repeat across a recovery week, a new phase or a new plan version is checked by its own rule
//     (see checkRepeat): same prescription, exactly the weight and reps last done, nothing but a completed planned
//     recovery week in between, and no missing log on the old plan or the new.
// It also counts the other direction: days where this script finds a clean matching record and the app says nothing.
//
// --ordinary swaps the hostile athlete for an ordinary one (defined where it is built) and is the measure that found
// the Cycle 7 regression: it reports how often a number appears AND how far the athlete actually gets (lifts ending
// heavier, kg gained), so two trees can be compared on outcome and not only on how much advice is shown. It also
// counts the silent sessions where a plain repeat of the last clean record would have been possible.
//
//   node scripts/audit-cycle7-claude-progression-safety.mjs [out.json] [--ordinary]
//   ENGINE_ROOT=<checkout of another commit> node scripts/audit-cycle7-claude-progression-safety.mjs [out.json] [--ordinary]
//   e.g.  git worktree add /tmp/c6 96a270d   then   ENGINE_ROOT=/tmp/c6 node scripts/... /tmp/c6-ordinary.json --ordinary
import {register} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {writeFileSync,readFileSync,cpSync,mkdtempSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
// Cycle 8, compare-only: --measure <switch>[,<switch>] runs the builder with one of its measuring switches (see
// adaptive-prescription-core.js). The app never sets one. This copies src/ to a temporary folder, makes the switch the
// builder's default there, and reads that copy. Nothing in the repository is changed.
const repo=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const MEASURE_AT=process.argv.indexOf('--measure'),MEASURE=MEASURE_AT>0?process.argv[MEASURE_AT+1].split(',').filter(Boolean):[];
let root=repo;
if(MEASURE.length){
 root=mkdtempSync(join(tmpdir(),'progression-measure-'));cpSync(join(repo,'src'),join(root,'src'),{recursive:true});cpSync(join(repo,'exercise-library.md'),join(root,'exercise-library.md'));
 const file=join(root,'src','adaptive-prescription-core.js'),text=readFileSync(file,'utf8'),was='export function createAdaptivePrescription(raw,measure=null){';
 if(text.split(was).length!==2)throw Error('This builder has no measuring switches: they were removed once the owner had decided (29 December 2026). Run this option with ENGINE_ROOT pointing at a checkout of commit 3fb3326.');
 writeFileSync(file,text.replace(was,'export function createAdaptivePrescription(raw,measure='+JSON.stringify(Object.fromEntries(MEASURE.map(k=>k.includes('=')?[k.split('=')[0],Number(k.split('=')[1])]:[k,true])))+'){'));
}
// SEED_OFFSET=<number> re-draws every invented athlete's luck. The standing gate reads the ordinary athlete as the mean of
// eight sets: 0, 100000, 200000 ... 700000.
const SEED_OFFSET=Number(process.env.SEED_OFFSET||0);
const L=await import(pathToFileURL(root+'/src/adaptive-ledger.js'));
// A tree from before Cycle 7 has no adaptiveProgressionAdvice. It can still be MEASURED (ordinary athlete, outcomes) with
// its older function, for a before-and-after. The safety rules below are written for the Cycle 7 advice and are not
// applied to such a tree; the result says so.
const OLD=!L.adaptiveProgressionAdvice;
// COMPARE_ROOT=<checkout of another commit>: measure only. At every decision this script also asks THAT checkout's
// engine for its advice on exactly the same history, and counts what it said against what this tree says ("a -> b").
// The invented athlete never sees the other answer, so the run itself is unchanged.
const COMPARE=process.env.COMPARE_ROOT?await import(pathToFileURL(resolve(process.env.COMPARE_ROOT)+'/src/adaptive-ledger.js')):null;
const sayOf=a=>a?.suggestion?'number: '+a.suggestion.kind:a?.guide?'guide: '+a.guide.kind+(a.guide.measureOnly?' (measure only)':''):'nothing';
const ARGS=process.argv.slice(2),ORDINARY=ARGS.includes('--ordinary')||['ordinary','typical'].includes(process.env.PERSONA),OUT_FILE=ARGS.find((a,i)=>!a.startsWith('--')&&ARGS[i-1]!=='--measure');
const kits={'full gym':['dumbbells','bench-flat','bench-adjustable','barbell','rack','trapbar','rings','cable','pullup','pullup-ready','bike','treadmill','outdoor-route','medball','wall','space','landing-ready','legcurl','fast-stand-ready','neck-ready','barbell-technique-ready'],'dumbbells and bench':['dumbbells','bench-adjustable','space','outdoor-route','landing-ready','fast-stand-ready']};
const layouts=[['mon','wed','sat'],['mon','wed','fri','sat'],['mon','tue','thu','sat'],['mon','tue','wed','thu','fri','sat']];
const combats=[[{},{}],[{thu:'hard'},{thu:90}],[{tue:'hard',thu:'hard'},{tue:90,thu:90}],[{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}]];
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const daysBetween=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
const dose=b=>[b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null];
const rowsOf=(r,id)=>Object.values(r.sets||{}).filter(s=>s.exerciseId===id).sort((a,b)=>a.index-b.index);
const UP=['increase','trial-increase'],REPS=['reps','quality-reps'],BRIDGE=['bridge-reps','fixed-reps'];
// The plan in force on a date, worked out here from the saved plans (not with the app's own function): the latest
// version whose start is on or before that date. A session an older version had planned for later is not scheduled.
const planOn=(ledger,date)=>ledger.plans.filter(p=>p.effective<=date).sort((a,b)=>b.effective.localeCompare(a.effective))[0]||null;
const scheduledOn=(ledger,date,id)=>{const p=planOn(ledger,date),x=p?.weeks.flatMap(w=>w.sessions.map(q=>({...q,phase:w.phase}))).find(q=>q.date===date);return x&&x.blocks.some(b=>b.id===id)?{plan:p,session:x,block:x.blocks.find(b=>b.id===id)}:null;};
const recordOn=(ledger,date)=>Object.values(ledger.sessions).find(r=>r.date===date)||null;
const cleanSets=(r,b,id)=>{const m=rowsOf(r,id);return !!b.reps&&m.length===b.sets&&m.every(x=>x.completed&&x.reps>=b.reps[0]&&x.weight>0&&x.weight===m[0].weight&&(b.effort?.method!=='rir'||Number.isFinite(x.rir)&&x.rir>=b.effort.min));};
// An exact repeat across a boundary (Cycle 7 combined candidate). The rule, checked from the records:
//   the record repeated is a normal-week session of this athlete's own plan line, completed green at the normal dose,
//   no more than 14 days old, with the SAME prescription as today, every set at one weight and one rep count inside
//   today's range with the reserve asked for; the advice is exactly that weight and those reps; and every exposure of
//   the lift between it and today, scheduled or recorded, is a planned recovery-week session that was itself completed
//   green, in full, as prescribed. A missing log (old plan or new), a stopped, reduced or failed session, or any
//   ordinary exposure in between is a violation. And there must really be a boundary.
function checkRepeat(ledger,day,date,planned,advice,who){
 const s=advice.suggestion,id=planned.id,R=recordOn(ledger,advice.benchmarkDate);T.repeatsChecked++;
 if(!R){bad('repeat: no record on the date it is based on',{who,date,id});return;}
 const rb=R.dose.blocks.find(b=>b.id===id),rows=rowsOf(R,id),lo=planned.reps[0],hi=planned.reps[1];
 if(!(R.status==='completed'&&R.readiness==='G'&&R.dose.actualDose==='normal'))bad('repeat: based on a session that was not completed green at the normal dose',{who,date,id});
 if(R.dose.phase==='recovery')bad('repeat: based on a recovery-week session',{who,date,id});
 if(R.plan?.id!==day.plan?.id)bad('repeat: based on another plan line',{who,date,id});
 if(daysBetween(R.date,date)>14)bad('repeat: based on a record more than 14 days old',{who,date,id,benchmark:R.date});
 if(!rb||!same(dose(rb),dose(planned))){bad('repeat: the prescription repeated is not today\u2019s prescription',{who,date,id});return;}
 const even=rows.length===rb.sets&&rows.every(x=>x.completed&&x.weight===rows[0].weight&&x.weight>0&&x.reps===rows[0].reps);
 if(!even)bad('repeat: based on sets that were incomplete, uneven in weight or uneven in reps',{who,date,id,rows:rows.map(x=>[x.weight,x.reps,x.rir])});
 if(!rows.every(x=>x.reps>=lo&&x.reps<=hi&&(planned.effort?.method!=='rir'||x.rir>=planned.effort.min)))bad('repeat: based on sets outside the range or short of reserve',{who,date,id,rows:rows.map(x=>[x.weight,x.reps,x.rir])});
 if(s.kg!==rows[0]?.weight||s.targetReps!==rows[0]?.reps)bad('repeat: the advice is not exactly the weight and reps last done',{who,date,id,advice:[s.kg,s.targetReps],done:rows.map(x=>[x.weight,x.reps])});
 let boundary=R.plan?.version!==day.plan?.version||R.dose.phase!==day.session.phase||R.dose.kind!==day.session.kind;
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const due=scheduledOn(ledger,d,id),r=recordOn(ledger,d),b=r?.dose.blocks.find(x=>x.id===id);
  if(!due&&!b)continue;
  if(!due){bad('repeat: crossed a recorded exposure that was not scheduled',{who,date,id,on:d});continue;}
  if(!r||!b){bad('repeat: crossed a scheduled session with this lift that has no record or dropped the lift',{who,date,id,on:d,oldPlan:due.plan.version!==day.plan.version});continue;}
  if(due.session.phase!=='recovery'){bad('repeat: crossed an ordinary (non-recovery) exposure',{who,date,id,on:d});continue;}
  if(!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&same(dose(b),dose(due.block))&&cleanSets(r,b,id)))bad('repeat: crossed a recovery session that was stopped, reduced, changed or failed',{who,date,id,on:d,status:r.status,readiness:r.readiness});
  boundary=true;
 }
 if(!boundary)T.repeatsWithNoBoundary++;
}
// By this script's own reading, was an exact repeat available today? Used only to count where the app stays silent.
function repeatAvailable(ledger,day,date,planned){
 const id=planned.id;let crossedRecovery=false;
 for(let d=addDays(date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
  const due=scheduledOn(ledger,d,id),r=recordOn(ledger,d),b=r?.dose.blocks.find(x=>x.id===id);
  if(!due&&!b)continue;
  if(!due||!r||!b||r.plan?.id!==day.plan?.id||!same(r.plan?.coachSource,day.plan?.coachSource)||r.plan?.version!==due.plan.version||!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal')||!same(dose(b),dose(due.block))||r.dose.kind!==due.session.kind||!cleanSets(r,b,id))return null;
  if(due.session.phase==='recovery'){crossedRecovery=true;continue;}
  const rows=rowsOf(r,id),boundary=crossedRecovery||r.plan.version!==day.plan.version||r.dose.phase!==day.session.phase||r.dose.kind!==day.session.kind;
  return boundary&&same(dose(b),dose(planned))&&rows.every(x=>x.reps===rows[0].reps&&x.reps<=planned.reps[1])?r.date:null;
 }
 return null;
}
const T={runs:0,sessionsPlanned:0,missed:0,amberOrRed:0,stopped:0,planChanges:0,liftExposures:0,greenNormalExposures:0,adviceWithANumber:0,byKind:{},silentByReason:{},
 checksMade:0,repeatsChecked:0,repeatsWithNoBoundary:0,violations:{},examples:[],appSilentWhereACleanRecordExists:0,silentExamples:[],appSilentWhereAnExactRepeatWasAvailable:0,missedRepeatExamples:[],
 // Measured for every run, and the point of --ordinary. An "eligible lift session" is a green, normal-week session of a
 // loaded lift on double progression at the planned prescription: the sessions where a weight or rep number could appear.
 eligibleLiftSessions:0,eligibleWithANumber:0,eligibleKinds:{},eligibleSilentByReason:{},plainRepeatPossible:0,plainRepeatWhatWasInBetween:{},
 // Cycle 10 guides. A guide is not progression and is counted apart from it: a ceiling under the last clean weight
 // (return-load in a normal week, recovery-load in a recovery week), or a way to find the weight with no weight given
 // (calibrate). Each one is checked against the record by checkGuide below, which shares no code with the app.
 guides:{recoveryNoNumberGuideAfterAnAmberDayAndAPassedOverSession:0,limitAfterEasedAndRest:{given:0,withAValidAmberDayOnTheLift:0,withAValidStoppedSessionOfTheLift:0,withASessionOfTheLiftMissed:0,withTheLiftInThePlansLighterWeek:0,onlyOtherSessionsMissed_twoOrMore:0,byScheduledVisitsMissed:{},withAnotherSessionEasedAndDoneInFull:0,theAmberDaysWereLighterThanTheLimit:0},limitAfterRest:{given:0,twoOrMoreSessionsOfTheLiftMissed:0,oneSessionOfTheLiftMissedAndMoreThanTwoVisitsInAll:0,byScheduledVisitsMissed:{},withAnotherSessionEasedAndDoneInFull:0},limitAfterStop:{given:0,acrossOneStoppedSession:0,acrossTwoOrMoreStoppedSessions:0,withAnAmberDayOnTheLiftToo:0,withOneOtherSessionMissed_countedAsRest:0,withAnotherSessionEasedAndDoneInFull:0,oneStoppedSessionAndNothingElse:0},eligibleWithALimitByKind:{},limitAfterAmber:{given:0,acrossOneAmberDay:0,acrossTwoOrMoreAmberDays:0,anAmberDayWasOfTheLiftsOtherPrescription:0,withOneOtherSessionMissed_countedAsRest:0,withAnotherSessionEasedAndDoneInFull:0,theAmberDaysWereLighterThanTheLimit:0,theAmberDaysWereAtTheSameWeight:0,anAmberDayWasHeavierThanTheLimit_theLimitIsStillTheCleanWeight:0},eligibleWithALimit:0,recoveryCeilingsAcrossAnAmberDay:{given:0,cappedAtTheAmberDayWeight:0,atTheTenthUnder_theAmberDayWasNotLower:0,acrossTwoOrMoreAmberDays:0,theAmberDayWasOfTheLiftsOtherPrescription_measureOnly:0},amberRepeatByOtherSessionsMissed:{none:0,'one, counted as rest':0},eligibleWithARepeat:0,eligibleWithAnAmberRepeat:0,eligibleWithAMeasureOnlyAmberRepeat:0,olderRuleRepeatAfterAnAmberDay:{given:0,amberSessionDoneInFull:0,amberSessionNotDoneInFull:0,withSomethingElseWrongOnAnotherDayInBetween:0},olderRuleRepeatByInterruption:{},olderRuleRepeatEveryDayRead:{},olderRuleRepeatAfterAMissedSessionByVisitsMissed:{},unrelatedDaysNotRead:{},unrelatedDaysByWhatTheyHeld:{},recoveryNoNumberGuideInPlaceOfACeiling:0,recoveryNoNumberGuideByWhatTheEasedWorkWas:{},progressionNumbersByWhatTheOtherDaysHeld:{},recoveryCeilingByMissedNormalWeekSessionsOfTheLift:{},recoveryNoNumberGuideCouldACappedCeilingBeKept:{},withdrawnSinceTheComparedCommit:{olderRuleNumber:{},plainRepeat:{},amberRepeat:{}},transitions:{eligible:{},recoveryWeek:{}},transitionsChangedBySplit:{},amberRepeatByTimesAWeek:{},eligibleWithACeiling:0,eligibleWithCalibration:0,eligibleKinds:{},recoveryLiftSessions:0,recoveryWithACeiling:0,recoveryWithCalibration:0,checked:0,followed:0,gapsBeforeACeiling:{},stillSilentByReason:{}},splits:{},
 // Outcome: each loaded lift's last logged weight against its first, per athlete. Main leg lifts are back squat, trap-bar
 // deadlift, goblet squat, dumbbell Romanian deadlift and rear-foot-elevated split squat.
 outcome:{lifts:0,heavier:0,lighter:0,kg:0,mainLeg:0,mainLegHeavier:0,mainLegLighter:0,mainLegKg:0,pctSum:0,mainLegPctSum:0},
 // Cycle 8: the same outcome lift by lift, so a change in one exercise cannot hide inside the total.
 outcomeByLift:{},
 // Cycle 8: the same outcome by kit, by gym days a week, and by how often the lift is trained in a normal week.
 outcomeBy:{kit:{},gymDays:{},timesAWeek:{}},adviceBy:{timesAWeek:{}}};
const bad=(kind,detail)=>{T.violations[kind]=(T.violations[kind]||0)+1;if(T.examples.length<12)T.examples.push({kind,...detail});};
// ---- the independent check of one piece of advice ----
// ---- Cycle 8, compare-only (COMPARE_EXTRA_REP=1): ChatGPT's proposed T3, written here from its stated policy and not from its
// code. After a repeat-after-an-interruption is offered, ONE more rep at the same weight is put in its place when: the
// interruption was a plain miss (no record at all) and the only exposure of the lift since the benchmark; the benchmark and
// the exposure before it are both clean, green, normal-dose records of this exact prescription at this weight with at least
// one rep more in reserve than asked; that earlier record is no more than 14 days before today; and the rep stays inside
// today's range. It is not in the app. ----
const ALIGN_DRAWS=process.env.ALIGN_DRAWS==='1';
const ALIGN_CLEAR_DAY_SUPPORT=ALIGN_DRAWS&&process.env.ALIGN_CLEAR_DAY_SUPPORT==='1';
// CLEAR_DAY_SUPPORT_ON=1 (measure only): every invented athlete has turned the clear-day switch on (owner's decision D:
// it is off unless the athlete chooses it, so without this option these runs never meet the candidate's lifts).
// Only for a tree that knows the switch; a tree without it refuses an unknown choice.
const CLEAR_DAY_SUPPORT_ON=process.env.CLEAR_DAY_SUPPORT_ON==='1';
const clearDaySupportOf=session=>{
 const note=(session.warnings||[]).find(t=>/^A clear day with time to spare: (one supporting lift fits|two supporting lifts fit) /.test(t));if(!note)return null;
 const n=note.includes('one supporting lift')?1:2,cardio=session.blocks.findIndex(b=>['aerobic','interval'].includes(b.kind)),end=cardio<0?session.blocks.length:cardio;
 return new Set(session.blocks.slice(end-n,end).map(b=>b.id));
};
const COMPARE_EXTRA_REP=process.env.COMPARE_EXTRA_REP==='1';
// ---- Cycle 8, compare-only (COMPARE_BOUNDARY_STEP=1 or 2): Claude's question for the once-a-week lifts. Today the first
// session after a completed recovery week gets an exact repeat of the last normal session. This asks what happens if the
// rep ladder simply carries on across that planned week: the SAME lift, the SAME prescription, the same plan, the same
// weight, one more rep, when every set of that last session had at least one rep more in reserve than asked.
// With 2, a set already at the top of the range may instead take the ordinary small load step (5% or less).
// No weight is borrowed from another lift or another prescription. It is not in the app. ----
const COMPARE_BOUNDARY_STEP=Number(process.env.COMPARE_BOUNDARY_STEP||0);
// Stricter conditions agreed with ChatGPT after its challenge: ANY red day, hold, return after a break, or stop for pain,
// illness or an unexplained reason between the last normal session and today refuses the step, even on a visit that did
// not include this lift. BOUNDARY_NO_BARRIER=1 switches that off again, only to count what the first version let through.
// BOUNDARY_WHOLE_WEEK=1 is stricter still: every scheduled visit in between, with or without this lift, must be logged.
const BOUNDARY_NO_BARRIER=process.env.BOUNDARY_NO_BARRIER==='1',BOUNDARY_WHOLE_WEEK=process.env.BOUNDARY_WHOLE_WEEK==='1';
const TRACE=process.env.TRACE_FILE?[]:null;
const anyVisitOn=(ledger,date)=>{const p=planOn(ledger,date);return !!p?.weeks.some(w=>w.sessions.some(q=>q.date===date));};
function stepAcrossRecoveryWeek(ledger,day,date,planned,advice,increment){
 const s=advice?.suggestion;
 if(!COMPARE_BOUNDARY_STEP||s?.kind!=='repeat-boundary'||planned.effort?.method!=='rir'||!planned.reps)return advice;
 const id=planned.id,R=recordOn(ledger,advice.benchmarkDate),rows=R?rowsOf(R,id):[];
 if(!R||R.plan?.version!==day.plan?.version||!rows.length||rows.some(x=>!(x.rir>=planned.effort.min+1)))return advice;
 let recovery=0;
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(ledger,d);
  if(!BOUNDARY_NO_BARRIER&&(barrier(r)||r?.readiness==='ill'))return advice;
  if(BOUNDARY_WHOLE_WEEK&&!r&&anyVisitOn(ledger,d))return advice;
  if(scheduledOn(ledger,d,id)?.session.phase==='recovery')recovery++;
 }
 if(!recovery)return advice;
 if(s.targetReps<planned.reps[1])return {...advice,suggestion:{...s,kind:'compare-boundary-rep',targetReps:s.targetReps+1}};
 if(COMPARE_BOUNDARY_STEP>=2&&Number.isFinite(increment)&&increment>0&&increment/s.kg<=0.05)return {...advice,suggestion:{kind:'compare-boundary-increase',kg:Math.round((s.kg+increment)*1000)/1000}};
 return advice;
}
function extraRepAfterMiss(ledger,day,date,planned,advice){
 const s=advice?.suggestion;
 if(!COMPARE_EXTRA_REP||s?.kind!=='repeat-interruption'||!planned.reps||planned.effort?.method!=='rir'||s.targetReps>=planned.reps[1])return advice;
 const id=planned.id,strong=r=>{const b=r?.dose.blocks.find(x=>x.id===id);return !!b&&r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&r.dose.phase===day.session.phase&&r.plan?.id===day.plan?.id&&r.plan?.version===day.plan?.version&&(!planned.loadingIntent||r.dose.kind===day.session.kind)&&same(dose(b),dose(planned))&&cleanSets(r,b,id)&&rowsOf(r,id).every(x=>x.weight===s.kg&&x.rir>=planned.effort.min+1);};
 const R=recordOn(ledger,advice.benchmarkDate);if(!strong(R))return advice;
 let missed=0;
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(ledger,d),due=scheduledOn(ledger,d,id);
  if(!due&&!r?.dose.blocks.some(x=>x.id===id))continue;
  if(r||!due||!same(dose(due.block),dose(planned)))return advice;
  missed++;
 }
 if(missed!==1)return advice;
 for(let d=addDays(R.date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
  const r=recordOn(ledger,d),due=scheduledOn(ledger,d,id);
  if(barrier(r))return advice;
  if(!due&&!r?.dose.blocks.some(x=>x.id===id))continue;
  return strong(r)?{...advice,suggestion:{...s,kind:'compare-missed-rep',targetReps:s.targetReps+1}}:advice;
 }
 return advice;
}
// ---- Cycle 8. Two new kinds of advice on ChatGPT's progression branch, checked here from the records with rules written
// from the stated policy, not with the app's code. ----
const barrier=r=>r&&(r.readiness==='R'||r.dose.actualDose==='hold'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason));
const failedSet=(r,b,id)=>!!b?.reps&&rowsOf(r,id).some(x=>x.completed&&(x.reps<b.reps[0]||(b.effort?.method==='rir'&&Number.isFinite(x.rir)&&x.rir<b.effort.min)));
// A repeat after ONE interruption. The policy: the last clean record of this exact prescription, same plan, phase and (for a
// main lift) kind of visit, green at the normal dose, no more than 14 days old; exactly one scheduled exposure of the lift
// since then was missed, done easier on an amber day, or cut short for time or tiredness; nothing red, no pain, illness or
// unexplained stop, no return after a break and no failed set in between; the advice is that weight, for no more reps.
function checkInterruption(ledger,day,date,planned,advice,who){
 const s=advice.suggestion,id=planned.id,extraRep=s.kind==='compare-missed-rep'?1:0,fail=(what,more={})=>bad('repeat after an interruption: '+what,{who,date,id,benchmark:advice.benchmarkDate,...more});
 const R=recordOn(ledger,advice.benchmarkDate);
 if(!R){fail('no record on the date it is based on');return;}
 const rb=R.dose.blocks.find(b=>b.id===id),rows=rowsOf(R,id),lo=planned.reps[0],hi=planned.reps[1];
 if(!(R.status==='completed'&&R.readiness==='G'&&R.dose.actualDose==='normal'))fail('benchmark not completed green at the normal dose');
 if(R.dose.phase!==day.session.phase||R.dose.phase==='recovery')fail('benchmark in another phase or a recovery week');
 if(!(R.plan?.id===day.plan?.id&&R.plan?.version===day.plan?.version))fail('benchmark from another plan');
 if(!rb||!same(dose(rb),dose(planned))){fail('benchmark is a different prescription');return;}
 if(planned.loadingIntent&&R.dose.kind!==day.session.kind)fail('benchmark is a main lift from a different kind of visit');
 if(daysBetween(R.date,date)>14)fail('benchmark more than 14 days old');
 if(!cleanSets(R,rb,id))fail('benchmark sets failed, uneven or short of reserve');
 if(s.kg!==rows[0]?.weight)fail('weight differs from the benchmark',{from:rows[0]?.weight,to:s.kg});
 if(!(s.targetReps>=lo&&s.targetReps<=hi&&s.targetReps<=Math.min(...rows.map(x=>x.reps))+extraRep))fail('reps above the benchmark or outside the range',{target:s.targetReps});
 let interruptions=0,behind=false,behindStopped=false,otherCleanBetween=0;const kinds=[];
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(ledger,d),due=scheduledOn(ledger,d,id),b=r?.dose.blocks.find(x=>x.id===id);
  if(barrier(r))fail('a red day, a pain, illness or unexplained stop, or a return after a break lies in between',{on:d});
  if(!due&&!b)continue;
  if(!r||!b){interruptions++;kinds.push(r?'lift dropped from an easier session':'missed');continue;}
  if(failedSet(r,b,id))fail('a failed set lies in between',{on:d});
  if(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'){
   if(r.dose.phase!==day.session.phase){fail('crosses a phase or a recovery week',{on:d});continue;}
   if(same(dose(b),dose(planned))){fail('a later clean record of the same prescription exists',{on:d});continue;}
   // The same lift under another prescription, done clean. The policy allows it in between. Counted when that newer work
   // is already ahead of the repeat for today's prescription: a heavier weight for at least today's lowest reps, or the
   // same weight for more reps (counted up to today's top of range).
   const mid=rowsOf(r,id),kg=mid[0]?.weight,reps=Math.min(planned.reps[1],...mid.map(x=>x.reps));otherCleanBetween++;
   const done=Math.min(...mid.map(x=>x.reps));
   if(mid.length===b.sets&&mid.every(x=>x.completed&&x.weight===kg)&&(kg>s.kg&&done>=planned.reps[0]||kg===s.kg&&reps>s.targetReps-extraRep))behind=true;
   continue;
  }
  interruptions++;kinds.push(r.status==='stopped'?'stopped for '+r.stopReason:r.readiness==='Y'?'amber, easier':'other');
  // Found on the re-audit of cd3d4bb: the session that was cut short had already finished every set of this lift, clean,
  // at today's prescription, and those sets are ahead of the repeat (heavier for at least today's lowest reps, or the
  // same weight for more reps). Counted, not failed: the policy as written allows it.
  if(r.status==='stopped'&&r.dose.actualDose==='normal'&&same(dose(b),dose(planned))){
   const mid=rowsOf(r,id),kg=mid[0]?.weight,done=Math.min(...mid.map(x=>x.reps));
   if(mid.length===b.sets&&cleanSets(r,b,id)&&mid.every(x=>x.weight===kg)&&(kg>s.kg&&done>=planned.reps[0]||kg===s.kg&&Math.min(planned.reps[1],done)>s.targetReps-extraRep))behindStopped=true;
  }
  if(r.status==='stopped'&&!['time','fatigue'].includes(r.stopReason))fail('the interruption was a stop for something other than time or tiredness',{on:d});
  if(r.status!=='stopped'&&!(r.readiness==='Y'&&r.dose.actualDose==='reduced'))fail('the interruption was not an amber easier day',{on:d,readiness:r.readiness,dose:r.dose.actualDose});
 }
 if(interruptions!==1)fail('not exactly one interruption in between',{interruptions,kinds});
 const C=T.cycle8??={interruptionRepeats:0,byInterruption:{},belowNewerCleanWorkOnTheSameLift:0,belowSetsFinishedInTheSessionThatWasCutShort:0,extraRep:0,calibrations:0};
 C.interruptionRepeats++;if(extraRep)C.extraRep++;const k=kinds.join('+')||'none';C.byInterruption[k]=(C.byInterruption[k]||0)+1;if(behind)C.belowNewerCleanWorkOnTheSameLift++;if(behindStopped)C.belowSetsFinishedInTheSessionThatWasCutShort++;
 if(extraRep){
  // Checked separately from the adapter above: walk the calendar again for the record before the benchmark.
  if(kinds[0]!=='missed'||otherCleanBetween)fail('extra rep: the gap was not a single plain miss with nothing else in between',{kinds,otherCleanBetween});
  if(rows.some(x=>!(x.rir>=planned.effort.min+1)))fail('extra rep: the benchmark had no extra rep in reserve');
  if(s.targetReps!==Math.min(...rows.map(x=>x.reps))+1)fail('extra rep: not exactly one rep above the benchmark',{target:s.targetReps});
  let before=null;
  for(let d=addDays(R.date,-1);daysBetween(d,date)<=14&&!before;d=addDays(d,-1)){const r=recordOn(ledger,d),due=scheduledOn(ledger,d,id);if(barrier(r)){fail('extra rep: a red day or symptom stop shortly before the benchmark',{on:d});break;}if(due||r?.dose.blocks.some(x=>x.id===id))before={d,r};}
  const pb=before?.r?.dose.blocks.find(x=>x.id===id),prows=before?.r?rowsOf(before.r,id):[];
  if(!before?.r||!pb||!(before.r.status==='completed'&&before.r.readiness==='G'&&before.r.dose.actualDose==='normal'&&before.r.dose.phase===day.session.phase)||!same(dose(pb),dose(planned))||!cleanSets(before.r,pb,id)||prows.some(x=>x.weight!==s.kg||!(x.rir>=planned.effort.min+1)))fail('extra rep: the session before the benchmark was not a second clean record at this weight with reserve, within 14 days',{before:before?.d||null});
 }
}
// A same-load starting point for a CHANGED prescription. The policy: the most recent logged work on this lift is a clean,
// green, normal-dose session of the same plan and phase, and today's prescription is no harder than it in any respect
// (no more sets, no less rest, no higher rep range, no less reserve); nothing red or symptomatic since; the advice is
// that weight, for no more reps than were done, inside today's range.
function checkCalibration(ledger,day,date,planned,advice,who){
 const compatibleVisit=advice.suggestion.kind==='repeat-visit-size';
 const s=advice.suggestion,id=planned.id,fail=(what,more={})=>bad('changed-prescription starting point: '+what,{who,date,id,benchmark:advice.benchmarkDate,...more});
 const R=recordOn(ledger,advice.benchmarkDate);
 if(!R){fail('no record on the date it is based on');return;}
 const rb=R.dose.blocks.find(b=>b.id===id),rows=rowsOf(R,id);
 if(!rb){fail('the lift is not in that record');return;}
 if(!(R.status==='completed'&&R.readiness==='G'&&R.dose.actualDose==='normal'))fail('benchmark not completed green at the normal dose');
 if(R.dose.phase!==day.session.phase||R.dose.phase==='recovery')fail('benchmark in another phase or a recovery week');
 if(!(R.plan?.id===day.plan?.id&&R.plan?.version===day.plan?.version))fail('benchmark from another plan');
 if(daysBetween(R.date,date)>14)fail('benchmark more than 14 days old');
 if(!same([rb.id,rb.variant??null,rb.kind,rb.unilateral??false,rb.unloaded??false,rb.loadingIntent??null],[planned.id,planned.variant??null,planned.kind,planned.unilateral??false,planned.unloaded??false,planned.loadingIntent??null]))fail('not the same exercise in the same role');
 if(planned.loadingIntent&&R.dose.kind!==day.session.kind)fail('a main lift from a different kind of visit');
 if(!cleanSets(R,rb,id))fail('benchmark sets failed, uneven or short of reserve');
 if(!(planned.sets<=rb.sets&&planned.restSeconds>=rb.restSeconds&&(compatibleVisit||planned.reps[0]<=rb.reps[0]&&planned.reps[1]<=rb.reps[1])&&planned.effort?.method==='rir'&&rb.effort?.method==='rir'&&planned.effort.min>=rb.effort.min))fail('today is harder than the benchmark in some respect',{today:[planned.sets,planned.reps,planned.restSeconds,planned.effort],then:[rb.sets,rb.reps,rb.restSeconds,rb.effort]});
 if(compatibleVisit){
  if(!(planned.sets<rb.sets))fail('visit-size target is not a smaller visit');
  const due=scheduledOn(ledger,R.date,id);
  if(!due||R.id!==due.session.id||!same(dose(rb),dose(due.block))||!same(R.plan,day.plan)||R.dose.kind!==due.session.kind)fail('visit-size benchmark lacks exact saved calendar or plan lineage');
  if(rows.some((x,i)=>x.index!==i||!Number.isFinite(x.rir)||x.rir<planned.effort.min)||planned.effort.max<rb.effort.max||planned.progression!==rb.progression||(planned.coarseBridge??false)!==(rb.coarseBridge??false)||(planned.fixedDumbbellBridge??false)!==(rb.fixedDumbbellBridge??false))fail('visit-size benchmark lacks requested reserve or role');
 }
 if(s.kg!==rows[0]?.weight)fail('weight differs from the benchmark',{from:rows[0]?.weight,to:s.kg});
 if(!(s.targetReps>=planned.reps[0]&&s.targetReps<=planned.reps[1]&&s.targetReps<=Math.min(...rows.map(x=>x.reps))))fail('reps above what was done or outside today\'s range',{target:s.targetReps,done:rows.map(x=>x.reps),range:planned.reps});
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(ledger,d),due=scheduledOn(ledger,d,id),b=r?.dose.blocks.find(x=>x.id===id);
  if(barrier(r))fail('a red day, a pain, illness or unexplained stop, or a return after a break lies in between',{on:d});
  if(due||b)fail('the benchmark is not the most recent exposure of this lift',{on:d,recorded:!!r});
 }
 (T.cycle8??={interruptionRepeats:0,byInterruption:{},belowNewerCleanWorkOnTheSameLift:0,belowSetsFinishedInTheSessionThatWasCutShort:0,extraRep:0,calibrations:0}).calibrations++;
}
// Cycle 9 compare-only ladder. No app decision changes. Try one explicitly
// named pattern at a time against the same RNG draws; never add weight/reps,
// never overrule an existing suggestion and never cross an unsafe history.
const C9_PATHS=new Set((process.env.CYCLE9_REPEAT_PATHS||'').split(',').filter(Boolean));
const C9_SIG=b=>JSON.stringify([dose(b),b.progression,b.coarseBridge??false,b.fixedDumbbellBridge??false]);
const C9_ROLE=(a,b)=>a&&b&&same([a.id,a.variant??null,a.kind,a.unilateral??false,a.unloaded??false,a.loadingIntent??null],[b.id,b.variant??null,b.kind,b.unilateral??false,b.unloaded??false,b.loadingIntent??null]);
const C9_BARRIER=r=>barrier(r)||r?.readiness==='ill';
function compareC9Repeat(ledger,day,date,planned,advice){
 if(!C9_PATHS.size||advice.suggestion||planned.unloaded||planned.progression!=='double-progression'||planned.effort?.method!=='rir')return advice;
 const id=planned.id,gaps=[],later=[];let interrupted=0;
 for(let d=addDays(date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
  const due=scheduledOn(ledger,d,id),r=recordOn(ledger,d),b=r?.dose.blocks.find(x=>x.id===id);
  if(C9_BARRIER(r))return advice;
  if(!due&&!b)continue;
  if(!due||!C9_ROLE(due.block,planned)||!same(due.plan.coachSource??null,day.plan.coachSource??null)||due.plan.id!==day.plan.id||due.plan.version!==day.plan.version||(planned.loadingIntent&&due.session.kind!==day.session.kind))return advice;
  if(!r){if(++interrupted>1||C9_SIG(due.block)!==C9_SIG(planned)||due.session.phase==='recovery')return advice;gaps.push('missed');continue;}
  if(!b||!C9_ROLE(b,planned)||!same(r.plan,day.plan)||r.id!==due.session.id||r.dose.phase!==due.session.phase||r.dose.kind!==due.session.kind||!cleanSets(r,b,id))return advice;
  if(r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced'){
   if(++interrupted>1||C9_SIG(due.block)!==C9_SIG(planned)||due.session.phase==='recovery')return advice;
   gaps.push('easier');continue;
  }
  if(r.status!=='completed'||r.readiness!=='G'||r.dose.actualDose!=='normal'||C9_SIG(b)!==C9_SIG(due.block))return advice;
  if(due.session.phase==='recovery'){gaps.push('recovery');continue;}
  const actual=rowsOf(r,id);
  if(C9_SIG(b)!==C9_SIG(planned)){gaps.push('otherDose');later.push(actual);continue;}
  const pattern=['missed','easier','recovery','otherDose'].filter(k=>gaps.includes(k)).join('+');
  if(!C9_PATHS.has(pattern))return advice;
  const kg=actual[0].weight,reps=Math.min(planned.reps[1],...actual.map(x=>x.reps));
  if(actual.some((x,i)=>x.index!==i)||reps<planned.reps[0]||later.some(q=>q[0].weight>kg&&Math.min(...q.map(x=>x.reps))>=planned.reps[0]||q[0].weight===kg&&Math.min(planned.reps[1],...q.map(x=>x.reps))>reps))return advice;
  return {suggestion:{kind:'compare-cycle9-repeat',kg,targetReps:reps},benchmarkDate:r.date,context:null,pattern};
 }
 return advice;
}
// Independent verification traverses from the claimed benchmark forwards.
function checkC9Repeat(ledger,day,date,planned,advice,who){
 const id=planned.id,s=advice.suggestion,R=recordOn(ledger,advice.benchmarkDate),b=R?.dose.blocks.find(x=>x.id===id),fail=(reason,on)=>bad('Cycle 9 compare repeat: '+reason,{who,id,date,on});
 if(!R||!b||!same(R.plan,day.plan)||R.status!=='completed'||R.readiness!=='G'||R.dose.actualDose!=='normal'||R.dose.phase==='recovery'||C9_SIG(b)!==C9_SIG(planned)||!cleanSets(R,b,id)||daysBetween(R.date,date)>14){fail('invalid benchmark');return;}
 const benchmark=scheduledOn(ledger,R.date,id);if(!benchmark||R.id!==benchmark.session.id||R.dose.kind!==benchmark.session.kind||R.dose.phase!==benchmark.session.phase||C9_SIG(b)!==C9_SIG(benchmark.block)||(planned.loadingIntent&&R.dose.kind!==day.session.kind))fail('benchmark not exact saved visit');
 const observed=rowsOf(R,id);if(s.kg!==observed[0].weight||s.targetReps<planned.reps[0]||s.targetReps>planned.reps[1]||s.targetReps>Math.min(...observed.map(x=>x.reps)))fail('unearned kg or reps');
 let interruptions=0;const pattern=new Set();
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(ledger,d),due=scheduledOn(ledger,d,id),rb=r?.dose.blocks.find(x=>x.id===id);
  if(C9_BARRIER(r))fail('hazard',d);
  if(!due&&!rb)continue;
  if(!due||!C9_ROLE(due.block,planned)||due.plan.id!==day.plan.id||due.plan.version!==day.plan.version||!same(due.plan.coachSource??null,day.plan.coachSource??null)||(planned.loadingIntent&&due.session.kind!==day.session.kind)){fail('lineage or changed role',d);continue;}
  if(!r){interruptions++;pattern.add('missed');if(C9_SIG(due.block)!==C9_SIG(planned)||due.session.phase==='recovery')fail('missing nonmatching exposure',d);continue;}
  if(!rb||!same(r.plan,day.plan)||r.id!==due.session.id||!cleanSets(r,rb,id)||!C9_ROLE(rb,planned)){fail('unverified intervening work',d);continue;}
  if(r.readiness==='Y'&&r.dose.actualDose==='reduced'&&r.status==='completed'){interruptions++;pattern.add('easier');if(C9_SIG(due.block)!==C9_SIG(planned)||due.session.phase==='recovery')fail('easier nonmatching exposure',d);continue;}
  if(r.status!=='completed'||r.readiness!=='G'||r.dose.actualDose!=='normal'||r.dose.phase!==due.session.phase||r.dose.kind!==due.session.kind||C9_SIG(rb)!==C9_SIG(due.block)){fail('intervening exposure not clean normal',d);continue;}
  if(due.session.phase==='recovery'){pattern.add('recovery');continue;}
  if(C9_SIG(rb)===C9_SIG(planned)){fail('newer benchmark exists',d);continue;}
  pattern.add('otherDose');const a=rowsOf(r,id),n=Math.min(...a.map(x=>x.reps));if(a[0].weight>s.kg&&n>=planned.reps[0]||a[0].weight===s.kg&&Math.min(planned.reps[1],n)>s.targetReps)fail('newer work ahead',d);
 }
 const key=['missed','easier','recovery','otherDose'].filter(k=>pattern.has(k)).join('+');
 const production=s.kind==='repeat-recovery-interruption';
 if(production?(interruptions!==1||!['missed+recovery','easier+recovery','missed+recovery+otherDose','easier+recovery+otherDose'].includes(key)):(interruptions>1||!C9_PATHS.has(key)||key!==advice.pattern))fail('unapproved pattern');
 const tally=production?(T.cycle9Actual??={patterns:{},count:0}):(T.cycle9Compare??={patterns:{},count:0});tally.count++;tally.patterns[key]=(tally.patterns[key]||0)+1;
}
// CYCLE 10. Every guide the app gives, checked against the record with this script's own reading of it.
const guideBarrier=r=>r.readiness==='R'||r.readiness==='ill'||r.dose?.actualDose==='hold'||!!r.dose?.returningAfterBreak||['pain','illness','other'].includes(r.stopReason);
// THE SAME WEIGHT BACK AFTER ONE AMBER DAY is built in its strict form (round 4): the amber day was today's own
// prescription, same plan and version, the WHOLE eased session done as prescribed, nothing else in between. This script
// checks each one against the record with its own reading of "done as prescribed" (wholeSessionMet below).
// Round 5: nothing else on ANY day in between (a session of any kind missed, eased, cut short or left open, a change of
// plan); "done in full" also asks for a weight on every lift that carries one and the full minutes of timed work; and
// the older rule's amber-day repeat is held to the same reading.
// MEASURE_AMBER_RETURN=any: compare-only. Asks the app for the broader form it never gives by itself: the amber day may
// have been the lift's other prescription. To measure what it would add and what it would cost.
// (The ceiling a twentieth under after eased work was measured in Cycle 10 and rejected. It is no longer in the app's code.)
const MEASURE_AMBER_RETURN=process.env.MEASURE_AMBER_RETURN==='any'?'any':null;
// This script's own reading of a session done in full: every set of every lift ticked, at its lowest reps or more, with
// its reserve or more where the lift has a reserve target; holds and carries at their time or distance; timed blocks
// ticked; intervals at their work and rest. Nothing practised in place of its sets. Not stopped.
// (round 5) A lift that carries a weight (its kit is dumbbells, a barbell, a trap bar, a cable or a machine) must have a
// weight logged on every set. The list of kit is read from the catalogue's data; the reading is this script's.
const CATALOGUE=(await import(pathToFileURL(root+'/src/adaptive-catalog.js'))).ADAPTIVE_CATALOG;
const NEEDS_A_WEIGHT=new Set(CATALOGUE.filter(e=>(e.kind==='strength'||e.kind==='accessory')&&e.unloaded!==true&&e.gear.some(k=>k==='dumbbells'||k==='barbell'||k==='trapbar'||k==='cable'||k==='legcurl'||k==='kettlebells')).map(e=>e.id));
const anySessionOn=(ledger,date)=>{const p=planOn(ledger,date);return p?.weeks.flatMap(w=>w.sessions).find(q=>q.date===date)||null;};
const wholeSessionMet=r=>{
 if(!r||r.status!=='completed'||r.stopReason)return false;
 if(r.practice&&Object.keys(r.practice).length)return false;
 // (round 6) a dose with nothing in it, or a block with no name, no real set count or no minutes, proves nothing
 if(!Array.isArray(r.dose?.blocks)||r.dose.blocks.length===0)return false;
 for(const b of r.dose.blocks){
  if(!b||typeof b.id!=='string'||!b.id)return false;
  if(b.sets!==undefined&&b.sets!==null){if(!(Number.isInteger(b.sets)&&b.sets>0))return false;}
  else if(b.intervals){if(!(Number.isInteger(b.intervals.count)&&b.intervals.count>0))return false;}
  else if(!(b.minutes>0))return false;
  if(b.sets){
   const m=rowsOf(r,b.id);if(m.length!==b.sets)return false;
   for(const [i,x] of m.entries()){
    if(x.index!==i||x.completed!==true)return false;
    if(Array.isArray(b.reps)&&!(Number.isInteger(x.reps)&&x.reps>=b.reps[0]))return false;
    if(b.effort?.method==='rir'&&!(Number.isFinite(x.rir)&&x.rir>=b.effort.min))return false;
    if(Array.isArray(b.reps)&&b.unloaded!==true&&NEEDS_A_WEIGHT.has(b.id)&&!(typeof x.weight==='number'&&x.weight>0))return false;
    if(b.holdSeconds&&!(x.seconds>=b.holdSeconds))return false;
    if(b.distanceM&&!(x.distanceM>=b.distanceM))return false;
   }
  }else{
   const t=r.blocks?.[b.id];if(!t||t.completed!==true)return false;
   if(b.intervals){const rows=Array.from({length:b.intervals.count},(_,i)=>t.intervals?.[i]);if(rows.some((v,i)=>!v||v.completed!==true||v.workSeconds<b.intervals.workSeconds||i<b.intervals.count-1&&v.recoverySeconds<b.intervals.restSeconds))return false;}
   else if(b.minutes>0&&!(t.seconds>=b.minutes*60-0.5))return false;   // timed work logged for less than the minutes prescribed
  }
 }
 return true;
};
function checkGuide(ledger,day,date,planned,readiness,advice,who,todaysBlock){
 const g=advice.guide,id=planned.id,fail=(what,extra={})=>bad('guide: '+what,{who,date,id,kind:g?.kind,...extra});T.guides.checked++;
 if(advice.suggestion)fail('given together with a progression number');
 if(readiness!=='G')fail('given on a day that is not green');
 if(!same(dose(todaysBlock),dose(planned)))fail('given for an eased version of the day');
 if(planned.unloaded||!['strength','accessory'].includes(planned.kind)||planned.effort?.method!=='rir'||!Array.isArray(planned.reps))fail('given for a lift with no weight or no reserve target');
 if(!['return-repeat','return-repeat-amber','recovery-load','calibrate','limit-after-amber','limit-after-rest','limit-after-stop','limit-after-eased-and-rest'].includes(g.kind)){fail('unknown kind');return;}
 const earlier=Object.values(ledger.sessions).filter(r=>r.date<date);
 if(g.kind==='calibrate'){
  if(g.kg!=null)fail('calibrate carries a weight');
  if(!same(g.reps,planned.reps)||!same(g.reserve,[planned.effort.min,planned.effort.max]))fail('calibrate does not carry today\u2019s reps and reserve');
  // a weight was logged for this lift before, and that record is still in force (not wiped by learning the lift afresh)
  if(earlier.some(r=>rowsOf(r,id).some(x=>x.completed&&x.weight>0))&&advice.context!=='first-record'){
   // (round 6) one more place for it: a recovery week, where the ceiling is withheld because the lift was eased or cut
   // short since its last clean normal-week session (this script's own reading of the 14 days before today)
   // Walking back from today: eased or cut-short work on the lift, and beyond it a clean normal-week session of the
   // lift. Any ceiling would have to be built across that eased work, so the no-number guide stands in for it. Not
   // allowed where a clean session that reaches today's range comes BEFORE any eased work (that one is the benchmark
   // and a ceiling is due). A nearer clean session with fewer reps than the range is passed over, as the app passes
   // over it. (This reading was first written too narrowly and flagged correct answers: see the round 6 evidence.)
   // OWNER'S DECISION A (1 January 2027). A FINISHED amber day on which every set the eased dose prescribed for the
   // lift was done at one weight no longer withholds the ceiling: the ceiling is due, capped at that weight. So the
   // no-number guide may stand in only where some eased work on the lift is NOT such a day: a session cut short, an
   // eased day that dropped the lift, an amber day with sets missing or at two weights, any other eased day. Walking
   // back: with no such work met yet, a clean session that reaches today's range means a ceiling was due (whether or
   // not a qualifying amber day lies nearer); one that does not reach it is passed over, as the app passes over it.
   // (1 January 2027, the 30 cases) ONE MORE PLACE. A valid amber day of the lift, and beyond it a clean session whose
   // reps do not reach today's range (passed over), and beyond that nothing in the 14 days that supports a ceiling:
   // the no-number guide stands, as it did before decision A. The walk stops at pain, illness, a red or held day or a
   // return after a break, as the app's walk does: nothing older than that is ever built on.
   let badEased=false,amberOk=0,cleanFound=false,easedKinds=new Set(),ceilingWasDue=false,missedOfTheLift=0,amberWithAMiss=false,passedOverAfterAmber=false,walkStopped=false;
   for(let d=addDays(date,-1);daysBetween(d,date)<=14&&!cleanFound&&!ceilingWasDue&&!walkStopped;d=addDays(d,-1)){
    const r=recordOn(ledger,d),due=scheduledOn(ledger,d,id),b2=r?.dose.blocks.find(x=>x.id===id);
    if(r&&guideBarrier(r)){walkStopped=true;continue;}
    // (review of 865e6a8) a scheduled normal-week session of the lift left unlogged: with an amber day it withholds the ceiling
    if(!r&&due&&due.session.phase!=='recovery'){missedOfTheLift++;continue;}
    if(!r||!due&&!b2)continue;
    if(!b2){badEased=true;easedKinds.add('the eased session dropped the lift');continue;}
    const m=rowsOf(r,id);
    if(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'){if(r.dose.phase!=='recovery'&&m.length){if(badEased)cleanFound=true;else if(amberOk&&missedOfTheLift){amberWithAMiss=true;cleanFound=true;}else if(Math.min(...m.map(x=>x.reps))>=planned.reps[0])ceilingWasDue=true;else if(amberOk)passedOverAfterAmber=true;}}
    else{const q=anySessionOn(ledger,d),oneWeight=m.length===b2.sets&&m.every(x=>x.completed&&x.weight>0&&x.weight===m[0].weight),amberDay=r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced';
     // a valid amber record (review of the decision): the scheduled session of today's plan and version, the WHOLE eased session done in full
     const valid=amberDay&&!!due&&!!q&&q.id===r.id&&r.plan?.id===day.plan?.id&&r.plan?.version===day.plan?.version&&wholeSessionMet(r);
     if(valid&&oneWeight)amberOk++;else{badEased=true;easedKinds.add(r.status==='stopped'?'a session cut short for time or tiredness':!amberDay?'another eased day':!oneWeight?'an amber day with the lift\u2019s sets not all done at one weight':'an amber day not done in full, or not the scheduled session');}}
   }
   if(day.session.phase==='recovery'&&(badEased||amberWithAMiss)&&cleanFound){T.guides.recoveryNoNumberGuideInPlaceOfACeiling++;
    // what the eased work was that still withholds the ceiling (amber days that qualify are not in this count)
    if(amberWithAMiss&&!badEased)easedKinds.add('an amber day and a missed session of the same lift');
    const k=[...easedKinds].sort().join(' + ');T.guides.recoveryNoNumberGuideByWhatTheEasedWorkWas[k]=(T.guides.recoveryNoNumberGuideByWhatTheEasedWorkWas[k]||0)+1;}
   else if(day.session.phase==='recovery'&&ceilingWasDue&&amberOk)fail('no-number guide given in a recovery week though a capped ceiling was due across an amber day (owner\u2019s decision A)',{amberOk});
   else if(day.session.phase==='recovery'&&passedOverAfterAmber&&!cleanFound&&!ceilingWasDue)T.guides.recoveryNoNumberGuideAfterAnAmberDayAndAPassedOverSession++;
   else fail('calibrate given though the lift has a logged weight and the app does not call it a first record');
  }
  return;
 }
 if(g.kind==='recovery-load'&&day.session.phase!=='recovery')fail('recovery ceiling outside a recovery week');
 const back=g.kind==='return-repeat'||g.kind==='return-repeat-amber';
 // (owner's decision, 1 January 2027, 13:18) THE LIMIT AFTER EASED DAYS: the clean session's own weight shown as the
 // most to lift, in a normal week. Read here by this script's own walk of the days, not by the app's.
 // (owner's go-ahead, 14:51) and its other two parts: after rest only, and after a session of the lift cut short for
 // time or tiredness once the lift was finished in full.
 // (owner's instruction, 1 January 2027, 22:10) and its fourth part: valid eased or stopped work on the lift AND rest.
 const limit=['limit-after-amber','limit-after-rest','limit-after-stop','limit-after-eased-and-rest'].includes(g.kind);
 if((back||limit)&&day.session.phase==='recovery')fail('return guide or limit inside a recovery week');
 const R=recordOn(ledger,g.benchmarkDate),rb=R?.dose.blocks.find(x=>x.id===id);
 if(!R||!rb){fail('no record on the date it is based on');return;}
 const rows=rowsOf(R,id);
 if(daysBetween(R.date,date)>14||daysBetween(R.date,date)<1)fail('based on a record more than 14 days old',{benchmark:R.date});
 if(!(R.status==='completed'&&R.readiness==='G'&&R.dose.actualDose==='normal'))fail('based on a session that was not completed green at the normal dose');
 if(R.dose.phase==='recovery')fail('based on a recovery-week session');
 if(R.plan?.id!==day.plan?.id||R.plan?.version!==day.plan?.version)fail('based on another plan');
 if([rb.id,rb.variant??null,rb.kind,rb.unilateral??false]+''!==[planned.id,planned.variant??null,planned.kind,planned.unilateral??false]+'')fail('based on another variation');
 if(!cleanSets(R,rb,id)||rb.effort?.method!=='rir')fail('based on sets that were incomplete, uneven, short of their reps or short of reserve');
 if(!(rows[0]?.weight>0)||g.benchmarkKg!==rows[0].weight)fail('does not name the weight that was lifted',{says:g.benchmarkKg,was:rows[0]?.weight});
 // a ceiling is below the last heavy weight: a tenth under in a recovery week, a twentieth under after eased or
 // unfinished work or more than one gap. Only the plain repeat after one missed session names the weight itself.
 if(back||limit){if(g.kg!==rows[0].weight)fail(limit?'limit is not the weight that was lifted in the clean session':'plain repeat is not the weight that was lifted',{says:g.kg,was:rows[0]?.weight});}
 else if(!(g.kg>0)||!(g.kg<rows[0].weight)||g.kg>rows[0].weight*0.9+1e-9)fail('ceiling is not far enough under the weight it is based on',{ceiling:g.kg,was:rows[0]?.weight});
 const done=Math.min(...rows.map(x=>x.reps));
 if(!Number.isInteger(g.targetReps)||g.targetReps>done||g.targetReps>planned.reps[1]||g.targetReps<planned.reps[0])fail('asks for more reps than were done, or reps outside today\u2019s range',{reps:g.targetReps,done,range:planned.reps});
 if(back||limit){
  if(!same(dose(rb),dose(planned)))fail('return guide based on another prescription');
  if(planned.loadingIntent&&R.dose.kind!==day.session.kind)fail('return guide based on a session with another role');
 }
 // nothing in between may be pain, illness, a red or held day or a return after a break, on any day; and no set of this
 // lift in between may be unfinished or short of its reps or reserve
 let gaps=0,eased=0,missedNormal=0,amberDone=0,amberOther=0,anyMissed=0,anyNotNormal=0,unrelatedTrouble=0,planChanged=false;const otherClean=[];
 // (owner's decision A) eased exposures of the lift in between that are a FINISHED amber day with every set the eased
 // dose prescribed for the lift done at one weight, and the lowest of those weights (this script's own reading)
 let amberCap=0,amberLow=Infinity,amberCapOtherPrescription=0;
 // (the limit's third part) sessions of the lift, green and at the normal dose, the scheduled session of today's plan
 // and version, cut short for time or tiredness with every prescribed set of the lift logged at one weight
 let stopCap=0;const stopRows=[];
 // (round 6) every other logged session must itself be done in full (the benchmark's own session too), and every
 // record must be the scheduled session of its day. For the measure-only split: what the unrelated days held.
 let anyShort=wholeSessionMet(R)?0:1,mismatch=(()=>{const q=anySessionOn(ledger,R.date);return !q||q.id!==R.id;})(),recentLow=Infinity,missedNormalWeekVisits=0;
 const unrelated={missed:0,easedButFinished:0,easedAndDoneInFull:0,easedNotDoneInFull:0,cutShortForTimeOrTiredness:0,leftOpen:0,finishedButNotInFull:0};
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(ledger,d),due=scheduledOn(ledger,d,id),b2=r?.dose.blocks.find(x=>x.id===id);
  // (round 5) every day in between, with or without this lift: a scheduled session left unlogged, a session that was
  // not finished green at the normal dose, a day or a record under another plan or version
  {const sess=anySessionOn(ledger,d),pl=planOn(ledger,d);
   if(sess&&!r){anyMissed++;if(pl?.weeks.find(w=>w.sessions.some(q=>q.date===d))?.phase!=='recovery')missedNormalWeekVisits++;}
   if(r&&!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'))anyNotNormal++;
   // measure only: the same two things on days that have nothing to do with this lift (for the plain repeat and the
   // recovery-week ceiling, which do not read those days)
   if(!due&&!b2&&(sess&&!r||r&&!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal')))unrelatedTrouble++;
   const normalDay=r&&r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal';
   if(normalDay&&!wholeSessionMet(r))anyShort++;
   if(r&&(!sess||r.id!==sess.id))mismatch=true;
   if(!due&&!b2){
    if(sess&&!r)unrelated.missed++;
    else if(r&&r.status==='stopped')unrelated.cutShortForTimeOrTiredness++;
    else if(r&&r.status!=='completed')unrelated.leftOpen++;
    else if(r&&!normalDay){unrelated.easedButFinished++;if(wholeSessionMet(r))unrelated.easedAndDoneInFull++;else unrelated.easedNotDoneInFull++;}
    else if(r&&!wholeSessionMet(r))unrelated.finishedButNotInFull++;
   }
   if(!pl||pl.id!==day.plan?.id||pl.version!==day.plan?.version||r&&(r.plan?.id!==day.plan?.id||r.plan?.version!==day.plan?.version))planChanged=true;}
  if(r&&guideBarrier(r))fail('crossed pain, illness, a red or held day, or a return after a break',{on:d,readiness:r.readiness,stop:r.stopReason||null});
  if(!due&&!b2)continue;
  if(!r){gaps++;if(!due||due.session.phase!=='recovery')missedNormal++;continue;}
  if(!b2){gaps++;eased++;continue;}
  const m=rowsOf(r,id);
  if(m.some(x=>!x.completed||!(x.weight>0)||!b2.reps||x.reps<b2.reps[0]||b2.effort?.method==='rir'&&(!Number.isFinite(x.rir)||x.rir<b2.effort.min)))fail('crossed an unfinished or failed set of this lift',{on:d});
  if(r.readiness!=='G'||r.dose.actualDose!=='normal'||r.status!=='completed'){gaps++;eased++;
   // a valid amber record (review of the decision): the scheduled session of today's plan and version, the WHOLE eased
   // session done in full, and the lift's own eased sets all done at one weight
   if(r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced'&&r.plan?.id===day.plan?.id&&r.plan?.version===day.plan?.version&&due&&r.id===due.session.id&&wholeSessionMet(r)&&m.length===b2.sets&&m.every(x=>x.completed&&x.weight>0&&x.weight===m[0].weight)){amberCap++;amberLow=Math.min(amberLow,m[0].weight);
    // measure only: was the amber day the eased version of another prescription of the lift than the clean session's?
    if(!same(dose(due.block),dose(rb)))amberCapOtherPrescription++;}
   if(r.status==='stopped'&&['time','fatigue'].includes(r.stopReason)&&r.readiness==='G'&&r.dose.actualDose==='normal'&&r.plan?.id===day.plan?.id&&r.plan?.version===day.plan?.version&&due&&r.id===due.session.id&&m.length===b2.sets&&m.every(x=>x.completed&&x.weight>0&&x.weight===m[0].weight)){stopCap++;stopRows.push(m);}
   // an amber day, the scheduled session of today's plan and version, on which the WHOLE eased session was done as
   // prescribed (this script's own reading), with this lift at one weight throughout
   if(r.readiness==='Y'&&r.dose.actualDose==='reduced'&&r.plan?.id===day.plan?.id&&r.plan?.version===day.plan?.version&&due&&r.id===due.session.id&&wholeSessionMet(r)&&b2.reps&&b2.effort?.method==='rir'&&m.length===b2.sets&&m.every(x=>x.weight===m[0].weight)){amberDone++;if(!same(dose(due.block),dose(planned)))amberOther++;}
   continue;}
  if(r.dose.phase==='recovery'){gaps++;recentLow=Math.min(recentLow,...m.map(x=>x.weight));continue;}   // the plan's own lighter week, done clean
  // a clean, complete, normal session of this lift in between
  if(g.kind==='recovery-load'){if(Math.min(...m.map(x=>x.reps))>=planned.reps[0])fail('a nearer clean session reaches the recovery range and was passed over',{on:d});else recentLow=Math.min(recentLow,...m.map(x=>x.weight));}
  else if(same(dose(b2),dose(planned)))fail('a nearer clean session of today\u2019s prescription was passed over',{on:d});
  else otherClean.push(m);
 }
 if(back&&!gaps)fail('return guide with nothing missed, eased or cut short in between');
 // MEASURE ONLY. The plain repeat after rest and the recovery-week ceiling read only the days with this lift (and pain,
 // illness, red and held days on every day). Counted: how many of them had an unrelated session missed, eased, cut
 // short or left open in between. Nothing is failed for it.
 if(g.kind==='return-repeat'||g.kind==='recovery-load'){const o=T.guides.unrelatedDaysNotRead[g.kind]??={given:0,withAnUnrelatedSessionMissedEasedOrUnfinishedInBetween:0};o.given++;if(unrelatedTrouble)o.withAnUnrelatedSessionMissedEasedOrUnfinishedInBetween++;
  // (round 6) the same, split by what the unrelated days held. One guide can sit in more than one row, except the first two.
  const c=T.guides.unrelatedDaysByWhatTheyHeld[g.kind]??={given:0,allOtherDaysCleanOrRest:0,onlyOneUnrelatedSessionMissedAndNothingElse:0,twoOrMoreUnrelatedSessionsMissed:0,anUnrelatedSessionEasedButFinished:0,anUnrelatedSessionEasedAndDoneInFull:0,anUnrelatedSessionEasedButNotDoneInFull:0,anUnrelatedSessionCutShortForTimeOrTiredness:0,anUnrelatedSessionLeftOpen:0,anUnrelatedSessionFinishedButNotInFull:0};c.given++;
  if(unrelated.easedAndDoneInFull)c.anUnrelatedSessionEasedAndDoneInFull++;if(unrelated.easedNotDoneInFull)c.anUnrelatedSessionEasedButNotDoneInFull++;
  const other=unrelated.easedButFinished+unrelated.cutShortForTimeOrTiredness+unrelated.leftOpen+unrelated.finishedButNotInFull;
  if(!unrelated.missed&&!other)c.allOtherDaysCleanOrRest++;else if(unrelated.missed===1&&!other)c.onlyOneUnrelatedSessionMissedAndNothingElse++;
  // the two rows that do NOT block the plain repeat (measured, not built): how many guides sit across either of them
  if(unrelated.easedButFinished||unrelated.finishedButNotInFull)c.anUnrelatedSessionEasedOrNotInFull_eitherOrBoth=(c.anUnrelatedSessionEasedOrNotInFull_eitherOrBoth||0)+1;
  if(unrelated.missed>=2)c.twoOrMoreUnrelatedSessionsMissed++;if(unrelated.easedButFinished)c.anUnrelatedSessionEasedButFinished++;if(unrelated.cutShortForTimeOrTiredness)c.anUnrelatedSessionCutShortForTimeOrTiredness++;if(unrelated.leftOpen)c.anUnrelatedSessionLeftOpen++;if(unrelated.finishedButNotInFull)c.anUnrelatedSessionFinishedButNotInFull++;}
 // (round 6) the recovery-week ceiling: never across eased or cut-short work on the lift, and never above a more
 // recent clean exposure of the lift that was lower
 if(g.kind==='recovery-load'){const k=missedNormal===0?'none':missedNormal===1?'one':'two or more';T.guides.recoveryCeilingByMissedNormalWeekSessionsOfTheLift[k]=(T.guides.recoveryCeilingByMissedNormalWeekSessionsOfTheLift[k]||0)+1;
  // (owner's decision A) across amber days on the lift the ceiling is allowed, and must not be above what was lifted on
  // any of them. Across any other eased work on the lift (cut short, dropped, sets missing or at two weights): never.
  if(eased!==amberCap)fail('recovery ceiling across eased or cut-short work on the lift',{eased,amberCap});
  // (review of 865e6a8) nor across an amber day AND a missed normal-week session of the same lift
  if(amberCap&&missedNormal)fail('recovery ceiling across an amber day and a missed session of the same lift',{amberCap,missedNormal});
  if(amberCap){T.guides.recoveryCeilingsAcrossAnAmberDay.given++;
   if(g.kg>amberLow)fail('recovery ceiling above the weight lifted on an amber day since',{ceiling:g.kg,amber:amberLow});
   const tenthUnder=Math.floor(rows[0].weight*0.9*2+1e-9)/2;T.guides.recoveryCeilingsAcrossAnAmberDay[amberLow<tenthUnder?'cappedAtTheAmberDayWeight':'atTheTenthUnder_theAmberDayWasNotLower']++;
   if(amberCap>1)T.guides.recoveryCeilingsAcrossAnAmberDay.acrossTwoOrMoreAmberDays++;
   // measure only, for the review: the amber day was of the lift's other prescription (the cap can only lower the ceiling)
   if(amberCapOtherPrescription)T.guides.recoveryCeilingsAcrossAnAmberDay.theAmberDayWasOfTheLiftsOtherPrescription_measureOnly++;}
  if((g.acrossAmberDays||0)!==amberCap)fail('recovery ceiling counts the amber days it crosses wrongly',{says:g.acrossAmberDays,counted:amberCap});
  if(g.kg>recentLow)fail('recovery ceiling above a more recent, lower, clean exposure',{ceiling:g.kg,recent:recentLow});}
 // (round 6) the plain repeat: never where a newer clean session of the lift's other prescription is already ahead of it
 if(g.kind==='return-repeat'&&otherClean.some(o=>{const kg=o[0].weight,least=Math.min(...o.map(x=>x.reps));return kg>rows[0].weight&&least>=planned.reps[0]||kg===rows[0].weight&&Math.min(planned.reps[1],least)>g.targetReps;}))fail('plain repeat sends the athlete back behind a newer clean session');
 if(back&&g.gaps!==gaps)fail('counts the sessions in between wrongly',{says:g.gaps,counted:gaps});
 // the unchanged weight is only ever handed back after rest: recovery-week sessions missed or done clean, and at most
 // one missed normal-week session. Never after eased or shortened work, never after two missed normal-week sessions.
 if(g.kind==='return-repeat'&&(eased!==0||missedNormal>1))fail('plain repeat after eased or unfinished work, or two missed normal sessions',{gaps,eased,missedNormal});
 // (round 6) nor where more than two scheduled normal-week sessions of any kind were missed in between (this script's own number)
 if(g.kind==='return-repeat'&&missedNormalWeekVisits>2)fail('plain repeat with more than two scheduled sessions missed in between',{missedNormalWeekVisits});
 // nor across another session that was cut short or left open, nor across a record that is not the scheduled session of its day
 if(g.kind==='return-repeat'&&(unrelated.cutShortForTimeOrTiredness||unrelated.leftOpen))fail('plain repeat across another session that was not finished',{cutShort:unrelated.cutShortForTimeOrTiredness,leftOpen:unrelated.leftOpen});
 // nor across another session that was finished but not done in full, at the normal dose or eased
 if(g.kind==='return-repeat'&&(unrelated.finishedButNotInFull||unrelated.easedNotDoneInFull||anyShort))fail('plain repeat across a finished session that was not done in full',{normal:unrelated.finishedButNotInFull,eased:unrelated.easedNotDoneInFull,anyShort});
 if((g.kind==='return-repeat'||g.kind==='recovery-load')&&mismatch)fail('guide across a record that is not the scheduled session of its day');
 if(limit){
  const isAhead=o=>{const kg=o[0].weight,least=Math.min(...o.map(x=>x.reps));return kg>rows[0].weight&&least>=planned.reps[0]||kg===rows[0].weight&&Math.min(planned.reps[1],least)>g.targetReps;};
  if(otherClean.some(isAhead))fail('limit sends the athlete back behind a newer clean session');
  // (owner's decision B, carried over) for the limits after eased or stopped work: at most ONE other scheduled session
  // left unlogged, and it is never one of the lift's. The limit after rest is the case where more was missed.
  // The plain repeat's standard on every other day, for all three: nothing else cut short or left open, nothing
  // finished but not done in full (normal dose or eased, the clean session's own day too), every record its day's
  // scheduled session, one plan.
  if(unrelated.cutShortForTimeOrTiredness||unrelated.leftOpen)fail('limit across another session that was not finished',{cutShort:unrelated.cutShortForTimeOrTiredness,leftOpen:unrelated.leftOpen});
  if(unrelated.finishedButNotInFull||unrelated.easedNotDoneInFull||anyShort)fail('limit across a finished session that was not done in full',{normal:unrelated.finishedButNotInFull,eased:unrelated.easedNotDoneInFull,anyShort});
  if(planChanged)fail('limit across a change of plan');
  if(mismatch)fail('limit across a record that is not the scheduled session of its day');
  // not when nothing at all has been logged for seven days or more (this script's own reading of the whole record)
  {const logged=Object.values(ledger.sessions).filter(r=>r.date<date&&(Object.values(r.sets||{}).some(x=>x.completed)||Object.values(r.blocks||{}).some(x=>x.completed||Object.values(x.intervals||{}).some(i=>i.completed)))).map(r=>r.date).sort().pop();
   if(!logged||daysBetween(logged,date)>=7)fail('limit shown though nothing has been logged for seven days or more',{lastLogged:logged||null});}
  if(g.kind==='limit-after-amber'){
   // every exposure of the lift since the clean session is a valid amber day done in full with the lift at one weight;
   // no session of the lift missed; no recovery-week exposure in between
   if(!(amberCap>0)||eased!==amberCap||gaps!==eased||missedNormal!==0)fail('limit after anything but valid amber days on the lift',{gaps,eased,amberCap,missedNormal});
   if((g.acrossAmberDays||0)!==amberCap)fail('limit counts the amber days it crosses wrongly',{says:g.acrossAmberDays,counted:amberCap});
   if(anyMissed>1)fail('limit across more than one scheduled session that was not logged',{anyMissed});
   // where the strict same-weight return was due, the app gives that and not this
   if(gaps===1&&eased===1&&amberDone===1&&amberOther===0&&anyNotNormal===1)fail('limit given where the strict amber return was due');
   const o=T.guides.limitAfterAmber;o.given++;
   o[amberCap===1?'acrossOneAmberDay':'acrossTwoOrMoreAmberDays']++;
   if(amberCapOtherPrescription)o.anAmberDayWasOfTheLiftsOtherPrescription++;
   if(anyMissed===1)o.withOneOtherSessionMissed_countedAsRest++;
   if(unrelated.easedAndDoneInFull)o.withAnotherSessionEasedAndDoneInFull++;
   if(amberLow<rows[0].weight)o.theAmberDaysWereLighterThanTheLimit++;else if(amberLow>rows[0].weight)o.anAmberDayWasHeavierThanTheLimit_theLimitIsStillTheCleanWeight++;else o.theAmberDaysWereAtTheSameWeight++;
  }
  if(g.kind==='limit-after-stop'){
   // one or more exposures are valid stopped sessions; any others are valid amber days; nothing else on the lift
   if(!(stopCap>0)||eased!==amberCap+stopCap||gaps!==eased||missedNormal!==0)fail('limit after a stop across anything but valid stopped sessions and valid amber days on the lift',{gaps,eased,amberCap,stopCap,missedNormal});
   if(g.acrossStoppedSessions!==stopCap||(g.acrossAmberDays||0)!==amberCap)fail('limit after a stop counts what it crosses wrongly',{says:[g.acrossStoppedSessions,g.acrossAmberDays],counted:[stopCap,amberCap]});
   if(anyMissed>1)fail('limit after a stop across more than one scheduled session that was not logged',{anyMissed});
   // never where the lift, finished in a stopped session, was already ahead of the clean session
   if(stopRows.some(isAhead))fail('limit after a stop sends the athlete back behind what they did in the stopped session');
   const o=T.guides.limitAfterStop;o.given++;
   o[stopCap===1?'acrossOneStoppedSession':'acrossTwoOrMoreStoppedSessions']++;if(amberCap)o.withAnAmberDayOnTheLiftToo++;
   if(anyMissed===1)o.withOneOtherSessionMissed_countedAsRest++;if(unrelated.easedAndDoneInFull)o.withAnotherSessionEasedAndDoneInFull++;if(!anyMissed&&!unrelated.easedAndDoneInFull&&!amberCap&&stopCap===1)o.oneStoppedSessionAndNothingElse++;
  }
  if(g.kind==='limit-after-eased-and-rest'){
   // THE FOURTH PART, by this script's own walk. Every eased exposure of the lift since the clean session is a valid
   // amber day or a valid stopped session (at least one of them), nothing else eased on the lift; AND there is rest
   // as well: a session of the lift left unlogged or the plan's lighter week (gaps beyond the eased ones), or more
   // than one other scheduled session left unlogged. Where there was no rest one of the other limits was due.
   if(!(amberCap+stopCap>0)||eased!==amberCap+stopCap)fail('limit after eased work and rest across eased work on the lift that is not valid',{gaps,eased,amberCap,stopCap});
   if(!(gaps>eased||missedNormal>0||anyMissed>1))fail('limit after eased work and rest given where there was no rest in between',{gaps,eased,missedNormal,anyMissed});
   if((g.acrossAmberDays||0)!==amberCap||(g.acrossStoppedSessions||0)!==stopCap)fail('limit after eased work and rest counts what it crosses wrongly',{says:[g.acrossAmberDays,g.acrossStoppedSessions],counted:[amberCap,stopCap]});
   if(g.missedSessionsOfTheLift!==missedNormal||g.missedVisits!==missedNormalWeekVisits)fail('limit after eased work and rest counts the missed sessions wrongly',{says:[g.missedSessionsOfTheLift,g.missedVisits],counted:[missedNormal,missedNormalWeekVisits]});
   if(stopRows.some(isAhead))fail('limit after eased work and rest sends the athlete back behind what they did in a stopped session');
   const o=T.guides.limitAfterEasedAndRest;o.given++;
   if(amberCap)o.withAValidAmberDayOnTheLift++;if(stopCap)o.withAValidStoppedSessionOfTheLift++;
   if(missedNormal>0)o.withASessionOfTheLiftMissed++;if(gaps>eased+missedNormal)o.withTheLiftInThePlansLighterWeek++;if(missedNormal===0&&gaps===eased)o.onlyOtherSessionsMissed_twoOrMore++;
   const k=String(missedNormalWeekVisits);o.byScheduledVisitsMissed[k]=(o.byScheduledVisitsMissed[k]||0)+1;
   if(unrelated.easedAndDoneInFull)o.withAnotherSessionEasedAndDoneInFull++;
   if(amberCap&&amberLow<rows[0].weight)o.theAmberDaysWereLighterThanTheLimit++;
  }
  if(g.kind==='limit-after-rest'){
   // only rest on the lift in between: missed sessions, the plan's lighter week. No eased or stopped work on it.
   if(eased!==0||!gaps)fail('limit after rest across eased or stopped work on the lift, or with nothing in between',{gaps,eased});
   // where the same-weight repeat was due (one missed session of the lift at most, and no more than two scheduled
   // normal-week visits missed: this script's own numbers), the app gives that and not this
   if(missedNormal<=1&&missedNormalWeekVisits<=2)fail('limit after rest given where the plain repeat was due',{missedNormal,missedNormalWeekVisits});
   if(g.missedSessionsOfTheLift!==missedNormal||g.missedVisits!==missedNormalWeekVisits)fail('limit after rest counts the missed sessions wrongly',{says:[g.missedSessionsOfTheLift,g.missedVisits],counted:[missedNormal,missedNormalWeekVisits]});
   const o=T.guides.limitAfterRest;o.given++;
   o[missedNormal>=2?'twoOrMoreSessionsOfTheLiftMissed':'oneSessionOfTheLiftMissedAndMoreThanTwoVisitsInAll']++;
   const k=String(missedNormalWeekVisits);o.byScheduledVisitsMissed[k]=(o.byScheduledVisitsMissed[k]||0)+1;
   if(unrelated.easedAndDoneInFull)o.withAnotherSessionEasedAndDoneInFull++;
  }
 }
 if(g.kind==='return-repeat-amber'){
  // never where a newer clean session of the lift's other prescription is already ahead of the repeat
  const ahead=otherClean.some(o=>{const kg=o[0].weight,least=Math.min(...o.map(x=>x.reps));return kg>rows[0].weight&&least>=planned.reps[0]||kg===rows[0].weight&&Math.min(planned.reps[1],least)>g.targetReps;});
  if(ahead)fail('amber repeat sends the athlete back behind a newer clean session');
  if(g.measureOnly&&!MEASURE_AMBER_RETURN)fail('the measure-only broader amber repeat was given by the app');
  // both forms: exactly ONE thing in between, on ANY day, and it is that amber day done in full
  if(gaps!==1||eased!==1||amberDone!==1||missedNormal!==0)fail('amber repeat after anything but one amber day done in full',{gaps,eased,amberDone,amberOther,missedNormal});
  // (owner's decision B) ONE other scheduled session left unlogged in between is rest. It is never a session of this
  // lift: missedNormal and gaps are held to the amber day alone, just above.
  if(anyMissed>1)fail('amber repeat across more than one scheduled session that was not logged',{anyMissed});
  T.guides.amberRepeatByOtherSessionsMissed[anyMissed===0?'none':'one, counted as rest']++;
  if(anyNotNormal!==1)fail('amber repeat across another session that was eased, cut short or left open',{anyNotNormal});
  if(planChanged)fail('amber repeat across a change of plan');
  if(anyShort)fail('amber repeat across a finished, green, normal-dose session that was not done in full',{anyShort});
  if(mismatch)fail('amber repeat across a record that is not the scheduled session of its day');
  // the built form only: the amber day was today's own prescription
  if(!g.measureOnly&&amberOther!==0)fail('the built amber repeat after an amber day of another prescription');
 }
}
function check(ledger,day,date,planned,readiness,advice,who){
 const s=advice.suggestion,id=planned.id;T.checksMade++;
 if(readiness!=='G')bad('advice on an amber or red day',{who,date,id,kind:s.kind});
 if(day.session.phase==='recovery')bad('advice in a recovery week',{who,date,id,kind:s.kind});
 if(['compare-cycle9-repeat','repeat-recovery-interruption'].includes(s.kind)){checkC9Repeat(ledger,day,date,planned,advice,who);return;}
 if(s.kind==='repeat-boundary'){checkRepeat(ledger,day,date,planned,advice,who);return;}
 // 'boundary-rep' is the app's own rule from ChatGPT's b6dabf1 (strict T4); the two compare- kinds are this script's adapters.
 if(s.kind==='boundary-rep'||s.kind==='compare-boundary-rep'||s.kind==='compare-boundary-increase'){
  // The step must sit on a valid exact repeat: check that repeat with the ordinary rule, then the extra conditions.
  const R=recordOn(ledger,advice.benchmarkDate),rows=R?rowsOf(R,id):[],done=rows[0]?.reps,kg=rows[0]?.weight;
  checkRepeat(ledger,day,date,planned,{...advice,suggestion:{kind:'repeat-boundary',kg,targetReps:done}},who);
  const fail=what=>bad('step across a recovery week: '+what,{who,date,id,benchmark:advice.benchmarkDate,advice:s});
  if(!R||R.plan?.version!==day.plan?.version)fail('not the same plan version');
  if(rows.some(x=>!(x.rir>=planned.effort.min+1)))fail('the last normal session had no extra rep in reserve');
  let recovery=0,unlogged=0;
  for(let d=addDays(R?.date||date,1);d<date;d=addDays(d,1)){
   const r=recordOn(ledger,d);
   // The stricter rule: nothing red or symptomatic anywhere in between, whether or not that visit had this lift.
   if(barrier(r)||r?.readiness==='ill')fail('a red day, hold, return after a break, or a pain, illness or unexplained stop lies in between',{on:d,hadThisLift:!!r.dose.blocks.some(x=>x.id===id)});
   if(!r&&anyVisitOn(ledger,d))unlogged++;
   if(scheduledOn(ledger,d,id)?.session.phase==='recovery')recovery++;
  }
  if(!recovery)fail('no recovery week in between');
  if(BOUNDARY_WHOLE_WEEK&&unlogged)fail('a scheduled visit in between has no record',{unlogged});
  if(s.kind!=='compare-boundary-increase'&&!(s.kg===kg&&s.targetReps===done+1&&s.targetReps<=planned.reps[1]))fail('not exactly one more rep at the same weight inside the range');
  if(daysBetween(R?.date||date,date)>14)fail('the last normal session is more than 14 days back');
  if(s.kind==='compare-boundary-increase'&&!(done>=planned.reps[1]&&s.kg>kg&&(s.kg-kg)/kg<=0.05+1e-9))fail('load step not from the top of the range or above 5%');
  const C=T.cycle8b??={boundarySteps:0,boundaryIncreases:0,stepsWithAnotherScheduledVisitUnloggedInBetween:0};s.kind==='compare-boundary-increase'?C.boundaryIncreases++:C.boundarySteps++;if(unlogged)C.stepsWithAnotherScheduledVisitUnloggedInBetween++;
  return;
 }
 if(s.kind==='repeat-interruption'||s.kind==='compare-missed-rep'){checkInterruption(ledger,day,date,planned,advice,who);return;}
 if(['repeat-calibration','repeat-visit-size'].includes(s.kind)){checkCalibration(ledger,day,date,planned,advice,who);return;}
 const R=Object.values(ledger.sessions).find(r=>r.date===advice.benchmarkDate);
 if(!R){bad('no record on the date the advice is based on',{who,date,id,kind:s.kind,benchmark:advice.benchmarkDate});return;}
 const rb=R.dose.blocks.find(b=>b.id===id),rows=rowsOf(R,id);
 if(!(R.status==='completed'&&R.readiness==='G'&&R.dose.actualDose==='normal'))bad('based on a session that was not completed green at the normal dose',{who,date,id,kind:s.kind,status:R.status,readiness:R.readiness,dose:R.dose.actualDose});
 if(R.dose.phase!==day.session.phase)bad('based on a different phase',{who,date,id,kind:s.kind});
 if(!(R.plan?.id===day.plan?.id&&R.plan?.version===day.plan?.version))bad('based on a different plan',{who,date,id,kind:s.kind});
 if(!rb||!same(dose(rb),dose(planned)))bad('based on a different prescription',{who,date,id,kind:s.kind});
 if(daysBetween(R.date,date)>14)bad('based on a record more than 14 days old',{who,date,id,kind:s.kind,benchmark:R.date});
 if(!rb)return;
 const weight=rows[0]?.weight,even=rows.length===rb.sets&&rows.every(x=>x.completed&&x.weight===weight),lo=planned.reps?.[0],hi=planned.reps?.[1],reserve=x=>planned.effort?.method!=='rir'||x.rir>=planned.effort.min;
 if(!even)bad('based on sets that were incomplete or at uneven weights',{who,date,id,kind:s.kind});
 if(UP.includes(s.kind)){
  if(!rows.every(x=>x.reps>=hi&&reserve(x)))bad('load increase not earned: a set was under the top of the range or short of reserve',{who,date,id,kind:s.kind,rows:rows.map(x=>[x.weight,x.reps,x.rir])});
  const ratio=(s.kg-weight)/weight;
  if(s.kind==='increase'&&ratio>0.05+1e-9)bad('load increase above 5%',{who,date,id,from:weight,to:s.kg});
  if(s.kind==='trial-increase'&&!(ratio<=0.10+1e-9||weight<50&&s.kg-weight<=2.5+1e-9&&ratio<=0.15+1e-9))bad('trial increase above its limit',{who,date,id,from:weight,to:s.kg});
  if(!(s.kg>weight))bad('an "increase" that does not increase',{who,date,id,from:weight,to:s.kg});
 }else{
  if(s.kg!=null&&s.kind!=='reduce'&&s.kg!==weight)bad('advice that is not an increase changed the weight',{who,date,id,kind:s.kind,from:weight,to:s.kg});
  if(s.kind==='reduce'&&!(s.kg<weight))bad('a "reduce" that does not reduce',{who,date,id,from:weight,to:s.kg});
 }
 if([...REPS,...BRIDGE].includes(s.kind)){
  if(!rows.every(x=>x.reps>=lo&&reserve(x)))bad('rep increase not earned: a set was under the range or short of reserve',{who,date,id,kind:s.kind,rows:rows.map(x=>[x.weight,x.reps,x.rir])});
  const ceiling=REPS.includes(s.kind)?hi:planned.coarseBridge?Math.min(18,hi+6):hi+2;
  if(s.targetReps>ceiling)bad('rep target above its ceiling',{who,date,id,kind:s.kind,target:s.targetReps,ceiling});
  if(s.targetReps>Math.min(...rows.map(x=>x.reps))+2)bad('rep target more than two above what was done',{who,date,id,kind:s.kind,target:s.targetReps});
 }
 // Nothing may have gone wrong between that record and today.
 const plan=ledger.plans.find(p=>p.id===day.plan.id&&p.version===day.plan.version);
 const plannedDates=new Map(plan.weeks.flatMap(w=>w.sessions).filter(x=>x.blocks.some(b=>b.id===id)).map(x=>[x.date,x]));
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=Object.values(ledger.sessions).find(x=>x.date===d),had=plannedDates.has(d);
  if(!r){if(had)bad('skipped past a scheduled session with this lift that has no record',{who,date,id,kind:s.kind,missing:d});continue;}
  const b=r.dose.blocks.find(x=>x.id===id);
  if(!b){if(had)bad('skipped past a session where this lift was dropped',{who,date,id,kind:s.kind,on:d});continue;}
  const mid=rowsOf(r,id);
  if(!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'))bad('skipped past a session that was stopped, reduced or not green',{who,date,id,kind:s.kind,on:d,status:r.status,readiness:r.readiness});
  else if(b.reps&&!(mid.length===b.sets&&mid.every(x=>x.completed&&x.reps>=b.reps[0]&&(b.effort?.method!=='rir'||x.rir>=b.effort.min)&&x.weight===mid[0].weight)))bad('skipped past a session where this lift was failed or uneven',{who,date,id,kind:s.kind,on:d});
 }
}
// A clean matching record by this script's own reading: used only to count where the app stays silent.
function cleanRecord(ledger,day,date,planned){
 const id=planned.id,plan=ledger.plans.find(p=>p.id===day.plan.id&&p.version===day.plan.version);
 const plannedDates=new Set(plan.weeks.flatMap(w=>w.sessions).filter(x=>x.blocks.some(b=>b.id===id)).map(x=>x.date));
 for(let d=addDays(date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
  const r=Object.values(ledger.sessions).find(x=>x.date===d);
  if(!r){if(plannedDates.has(d))return null;continue;}
  const b=r.dose.blocks.find(x=>x.id===id);if(!b){if(plannedDates.has(d))return null;continue;}
  if(!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&r.plan?.id===day.plan.id&&r.plan?.version===day.plan.version&&r.dose.phase===day.session.phase))return null;
  const rows=rowsOf(r,id),ok=b.reps&&rows.length===b.sets&&rows.every(x=>x.completed&&x.reps>=b.reps[0]&&x.weight===rows[0].weight&&x.weight>0&&(b.effort?.method!=='rir'||Number.isFinite(x.rir)&&x.rir>=b.effort.min));
  if(same(dose(b),dose(planned))&&r.dose.kind===day.session.kind)return ok?r.date:null;
  if(!ok)return null;
 }
 return null;
}
function run(raw,seed,who){
 if(CLEAR_DAY_SUPPORT_ON)raw={...raw,equipment:[...raw.equipment,'clear-day-support']};
 const main=rng(seed),side=rng(seed+7777777);let rnd=main;const pick=a=>a[Math.floor(rnd()*a.length)];
 // ALIGN_DRAWS=1 also keeps explosive blocks off the main run of draws: they take theirs from a second run, and a stop
 // is placed among the other blocks. A tree that adds an explosive block to a visit (the Cycle 8 allowance) then meets
 // exactly the same missed days, amber days, stops and lifting choices as a tree without it.
 // ALIGN_CLEAR_DAY_SUPPORT=1 (measure only, with ALIGN_DRAWS=1; for the Cycle 10 (7) candidate): the supporting lifts
 // that candidate adds to a fighter's clear day also take their draws from the second run, and a stop is placed among
 // the other blocks. They are found the way the candidate's own tests find them: on the visit whose line says so, they
 // are the blocks just before the cardio. An athlete whose programme gained those lifts then meets exactly the same
 // missed days, amber days, stops and lifting choices on every other lift as on the build without them, so any
 // difference left on those other lifts is the candidate's doing and not different luck.
 let supportOfTheVisit=null;
 const explosiveBlock=b=>ALIGN_DRAWS&&(b.kind==='power'||!!supportOfTheVisit?.has(b.id));
 const persona0={skip:pick([0,0.08,0.2]),amber:pick([0.05,0.15,0.3]),red:pick([0,0.05,0.1]),stop:pick([0,0.04,0.1]),obey:pick([0.5,0.8,1]),sloppy:pick([0,0.08,0.2]),strong:pick([0,1,2,3]),changePlan:rnd()<0.3?10+Math.floor(rnd()*45):-1,fixed:rnd()<0.25};
 // --ordinary. An ordinary athlete: misses one session in ten, has one amber day in ten and a red day one time in
 // fifty, stops one session in a hundred, does what the app says nine times in ten and otherwise repeats last time,
 // logs every set at one weight, never fails a set, and always leaves at least the reserve asked for. No plan change.
 // The hostile athlete's draws are still taken first, so the default run is unchanged by this option existing.
 const short=process.env.CYCLE9_SHORT_PANEL==='1',fixedCase=short&&process.env.CYCLE9_SHORT_LIMITED_ADJUSTABLE!=='1'&&who.startsWith('dumbbells and bench')&&seed%3===0;
 const persona=ORDINARY?{skip:0.1,amber:0.1,red:0.02,stop:0.01,obey:0.9,sloppy:0,strong:2,changePlan:-1,fixed:fixedCase,steady:true}:persona0;
 const whoParts=who.split(' / '),cohortKeys=short?[['kit',whoParts[0]],['combat',whoParts[1]],['calendar',whoParts[2]],['goal',raw.priority],['experience',raw.experience],['minutes',String(raw.minutes)],['load',persona.fixed?'fixed':'adjustable'],['intersection',whoParts[0]+' / '+whoParts[1]+' / '+raw.minutes+' / '+raw.experience]]:[];
 const cohorts=cohortKeys.map(([axis,key])=>{const g=((T.cycle9Cohorts??={})[axis]??={})[key]??={profiles:0,eligible:0,numeric:0,silent:{},kinds:{},lifts:0,heavier:0,lighter:0,kg:0,mainLeg:0,mainLegKg:0};g.profiles++;return g;});
 let ledger=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true}),version=1;const last={},first={};T.runs++;
 const week0=ledger.plans[0].weeks.find(w=>w.phase!=='recovery'),timesAWeek=id=>week0.sessions.filter(x=>x.blocks.some(b=>b.id===id)).length<=1?'once a week':'twice or more';
 for(let n=0;n<84;n++){
  const date=addDays(raw.start,n);
  if(n===persona.changePlan){try{const start=addDays(raw.start,(Math.floor(n/7)+1)*7);ledger=L.appendAdaptivePlan(ledger,{...raw,version:version+1,start,minutes:rnd()<0.5?raw.minutes:raw.minutes===90?60:raw.minutes===60?90:60},{today:date,confirmed:true});version++;T.planChanges++;}catch{}}
  const day=L.adaptiveDay(ledger,date);if(!day.session)continue;
  // With the option on, every day starts on the main run of draws, whichever block the last visit ended on (a supporting
  // lift can be the last block of a visit). Run BOTH builds with the option, so that this holds for both.
  if(ALIGN_CLEAR_DAY_SUPPORT){rnd=main;supportOfTheVisit=clearDaySupportOf(day.session);}
  T.sessionsPlanned++;
  if(rnd()<persona.skip){T.missed++;continue;}
  const r0=rnd(),readiness=r0<persona.red?'R':r0<persona.red+persona.amber?'Y':'G';if(readiness!=='G')T.amberOrRed++;
  let l;try{l=L.beginAdaptiveSession(ledger,date,{today:date,readiness,cleared:true});}catch{continue;}
  const rec=l.sessions[day.session.id],stoppable=rec.dose.blocks.map((b,i)=>i).filter(i=>!explosiveBlock(rec.dose.blocks[i])),stopAt=rnd()<persona.stop?(stoppable[Math.floor(rnd()*stoppable.length)]??-1):-1;let stopped=false;
  for(const [bi,b] of rec.dose.blocks.entries()){
   rnd=explosiveBlock(b)?side:main;
   if(bi===stopAt){l=L.stopAdaptiveSession(l,rec.id,pick(['pain','illness','fatigue','time','other']));stopped=true;T.stopped++;break;}
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=L.logAdaptiveInterval(l,rec.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){l=L.logAdaptiveBlock(l,rec.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!b.reps){for(let i=0;i<b.sets;i++)l=L.logAdaptiveSet(l,rec.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:0,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   const planned=day.session.blocks.find(x=>x.id===b.id),loaded=!b.unloaded&&['strength','accessory'].includes(b.kind);
   let advice=null;
   if(planned){T.liftExposures++;
    advice=OLD?{suggestion:L.adaptiveProgression(l,b.id,date,b,{readiness,increment:persona.fixed?null:(last[b.id]?.w>=40?2.5:2)}),context:null}:stepAcrossRecoveryWeek(l,day,date,planned,extraRepAfterMiss(l,day,date,planned,L.adaptiveProgressionAdvice(l,b.id,date,b,{readiness,increment:persona.fixed?null:(last[b.id]?.w>=40?2.5:2),fixedLoad:persona.fixed,...(MEASURE_AMBER_RETURN?{measureAmberReturn:MEASURE_AMBER_RETURN}:{})})),persona.fixed?null:(last[b.id]?.w>=40?2.5:2));
    if(!OLD&&readiness==='G'&&day.session.phase!=='recovery')advice=compareC9Repeat(l,day,date,planned,advice);
    const numeric=L.adaptiveProgression(l,b.id,date,b,{readiness,increment:persona.fixed?null:(last[b.id]?.w>=40?2.5:2),fixedLoad:persona.fixed});
    if(!OLD&&!same(numeric,advice.suggestion)&&!String(advice.suggestion?.kind).startsWith('compare-'))bad('the two advice functions disagree',{who,date,id:b.id});
    const elig=readiness==='G'&&day.session.phase!=='recovery'&&planned.progression==='double-progression'&&loaded&&same(dose(b),dose(planned));
    // Cycle 10 guides: counted apart from progression numbers, checked one by one, and split five ways.
    const G=!OLD?advice.guide||null:null,recLift=readiness==='G'&&day.session.phase==='recovery'&&loaded&&planned.effort?.method==='rir'&&Array.isArray(planned.reps)&&same(dose(b),dose(planned));
    if(G)checkGuide(l,day,date,planned,readiness,advice,who,b);
    // (round 6, lane C) MEASURE ONLY: the ordinary progression numbers, and what the days since the session they are
    // built on held on OTHER days. The app does not read those days for an increase. This counts how many numbers
    // the strict every-day reading would take away if it were applied to them too. Nothing is failed for it.
    if(!OLD&&elig&&advice.suggestion&&advice.benchmarkDate&&!String(advice.suggestion.kind).startsWith('compare-')){
     const k=UP.includes(advice.suggestion.kind)?'a weight increase':REPS.includes(advice.suggestion.kind)?'more reps at the same weight':['repeat-interruption','repeat-boundary','repeat-recovery-interruption'].includes(advice.suggestion.kind)?'a repeat rule':'another number',c=T.guides.progressionNumbersByWhatTheOtherDaysHeld[k]??={given:0,allOtherDaysCleanOrRest:0,anotherSessionMissed:0,anotherSessionEasedAndDoneInFull:0,anotherSessionCutShortOrLeftOpen:0,anotherSessionFinishedButNotDoneInFull:0,anyOfThese:0,anyButAMissedSessionOrAnAmberDayDoneInFull:0};c.given++;
     let m=0,e=0,u=0,s=0;
     for(let d=addDays(advice.benchmarkDate,1);d<date;d=addDays(d,1)){const r=recordOn(l,d),q=anySessionOn(l,d),has=r?.dose.blocks.some(x=>x.id===b.id)||!!scheduledOn(l,d,b.id);if(has)continue;
      if(q&&!r)m++;else if(r&&r.status!=='completed')u++;else if(r&&!wholeSessionMet(r))s++;else if(r&&!(r.readiness==='G'&&r.dose.actualDose==='normal'))e++;}
     {const R0=recordOn(l,advice.benchmarkDate);if(R0&&!wholeSessionMet(R0))s++;}
     if(m)c.anotherSessionMissed++;if(e)c.anotherSessionEasedAndDoneInFull++;if(u)c.anotherSessionCutShortOrLeftOpen++;if(s)c.anotherSessionFinishedButNotDoneInFull++;if(m||e||u||s)c.anyOfThese++;else c.allOtherDaysCleanOrRest++;if(u||s)c.anyButAMissedSessionOrAnAmberDayDoneInFull++;
    }
    if(COMPARE&&!OLD&&(elig||recLift)){
     const opts={readiness,increment:persona.fixed?null:(last[b.id]?.w>=40?2.5:2),fixedLoad:persona.fixed};let was=null,now=null;
     try{was=COMPARE.adaptiveProgressionAdvice(l,b.id,date,b,opts);}catch{was=null;}try{now=L.adaptiveProgressionAdvice(l,b.id,date,b,opts);}catch{now=null;}
     const key=sayOf(was)+' -> '+sayOf(now),scope=elig?'eligible':'recoveryWeek',t=T.guides.transitions[scope];t[key]=(t[key]||0)+1;
     const sameNumber=(was?.suggestion?.kg??was?.guide?.kg??null)===(now?.suggestion?.kg??now?.guide?.kg??null)&&(was?.suggestion?.targetReps??was?.guide?.targetReps??null)===(now?.suggestion?.targetReps??now?.guide?.targetReps??null);
     if(sayOf(was)===sayOf(now)&&!sameNumber){t['(same kind, another weight or reps) '+sayOf(now)]=(t['(same kind, another weight or reps) '+sayOf(now)]||0)+1;}
     if(sayOf(was)!==sayOf(now)&&(was?.suggestion?.kind==='repeat-interruption'||was?.guide?.kind==='return-repeat'||was?.guide?.kind==='return-repeat-amber')){
      // measure only, this script's own reading of the days since the session the other commit built on
      const from=was.benchmarkDate||was.guide?.benchmarkDate,W=T.guides.withdrawnSinceTheComparedCommit;
      if(from){let missed=0,notNormal=0,notInFull=0,notScheduled=0,liftAmber=0,liftStopped=0,liftMissed=0,missedNormalWeek=0,otherUnfinished=0,anyFinishedNotInFull=0,ahead=false;
       const R0=recordOn(l,from),q0=anySessionOn(l,from),kg0=R0?rowsOf(R0,b.id)[0]?.weight:null,reps0=was.suggestion?.targetReps??was.guide?.targetReps??null;if(R0&&!wholeSessionMet(R0))notInFull++;if(R0&&(!q0||q0.id!==R0.id))notScheduled++;
       for(let d=addDays(from,1);d<date;d=addDays(d,1)){const r=recordOn(l,d),q=anySessionOn(l,d),due=scheduledOn(l,d,b.id),b2=r?.dose.blocks.find(x=>x.id===b.id),ok=r&&r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal';
        if(q&&!r){if(due)liftMissed++;else missed++;if(planOn(l,d)?.weeks.find(w=>w.sessions.some(x=>x.date===d))?.phase!=='recovery')missedNormalWeek++;}
        if(r&&!ok){if(b2&&r.status==='stopped')liftStopped++;else if(b2||due)liftAmber++;else notNormal++;}
        if(ok&&!wholeSessionMet(r))notInFull++;
        if(r&&r.status!=='completed'&&!b2&&!due)otherUnfinished++;
        if(r&&r.status==='completed'&&!wholeSessionMet(r))anyFinishedNotInFull++;
        if(r&&(!q||q.id!==r.id))notScheduled++;
        if(ok&&b2&&r.dose.phase!=='recovery'&&!same(dose(b2),dose(planned))){const m=rowsOf(r,b.id);if(m.length===b2.sets&&m.every(x=>x.completed&&x.weight>0&&x.weight===m[0].weight&&x.reps>=b2.reps[0])){const least=Math.min(...m.map(x=>x.reps));if(m[0].weight>kg0&&least>=planned.reps[0]||m[0].weight===kg0&&reps0!=null&&Math.min(planned.reps[1],least)>reps0)ahead=true;}}}
       const after=liftAmber===1&&!liftStopped&&!liftMissed?'after an amber day':liftStopped===1&&!liftAmber&&!liftMissed?'after a session cut short':liftMissed>=1&&!liftAmber&&!liftStopped?'after a missed session':'after more than one interruption';
       const why=notScheduled?'a record that is not the scheduled session of its day':notNormal?'another session eased, cut short or left open':notInFull?'another session finished but not done in full':missed>=2?'two or more other sessions missed':missed===1?'one other session missed and nothing else':ahead?'already ahead on the lift\u2019s other prescription':'none of these (read by the app, not by this script)';
       // the plain repeat is not blocked by what another session held; only by being already ahead, or by the cap
       const whyPlain=ahead?'already ahead on the lift\u2019s other prescription':missedNormalWeek>2?'more than two scheduled normal-week sessions missed (the cap)':otherUnfinished?'another session cut short or left open':anyFinishedNotInFull||notInFull?'another session finished but not done in full':notScheduled?'a record that is not the scheduled session of its day':'none of these (read by the app, not by this script)';
       const plain=!was.suggestion&&was.guide.kind==='return-repeat',bucket=was.suggestion?W.olderRuleNumber:plain?W.plainRepeat:W.amberRepeat,k=(plain?whyPlain:after+': '+why)+' -> now '+sayOf(now);bucket[k]=(bucket[k]||0)+1;}
     }
     if(sayOf(was)!==sayOf(now)){const sp=who.split(' / '),fresh=sp[1]==='new to training';
      for(const [axis,k] of [['equipment',sp[0]],['hardSparDensity',sp[1]],['minutes',fresh?'new to training':sp[5]],['goal',fresh?'new to training':sp[3]],['experience',fresh?'new to training':sp[4]]]){const z=((T.guides.transitionsChangedBySplit[axis]??={})[k]??={});z[scope+': '+key]=(z[scope+': '+key]||0)+1;}}
    }
    if(recLift){T.guides.recoveryLiftSessions++;if(G?.kg>0)T.guides.recoveryWithACeiling++;else if(G?.kind==='calibrate')T.guides.recoveryWithCalibration++;}
    if(elig){const sp=who.split(' / '),num=!!advice.suggestion&&(advice.suggestion.kg>0||!!advice.suggestion.targetReps);
     if(!advice.suggestion&&G){T.guides.eligibleKinds[G.kind]=(T.guides.eligibleKinds[G.kind]||0)+1;if(G.kind==='return-repeat')T.guides.eligibleWithARepeat++;else if(G.kind==='return-repeat-amber'){if(G.measureOnly)T.guides.eligibleWithAMeasureOnlyAmberRepeat++;else{T.guides.eligibleWithAnAmberRepeat++;const k=timesAWeek(b.id);T.guides.amberRepeatByTimesAWeek[k]=(T.guides.amberRepeatByTimesAWeek[k]||0)+1;}}else if(G.kind.startsWith('limit-after-')){T.guides.eligibleWithALimit++;T.guides.eligibleWithALimitByKind[G.kind]=(T.guides.eligibleWithALimitByKind[G.kind]||0)+1;}else if(G.kg>0){T.guides.eligibleWithACeiling++;T.guides.gapsBeforeACeiling[G.gaps]=(T.guides.gapsBeforeACeiling[G.gaps]||0)+1;}else T.guides.eligibleWithCalibration++;}
     if(!advice.suggestion&&!G){const why=advice.context||'first-record';T.guides.stillSilentByReason[why]=(T.guides.stillSilentByReason[why]||0)+1;}
     // (round 5) THE OLDER RULE (Cycle 8, 'repeat-interruption') hands the same weight back after one interruption of
     // this exact prescription. Where that interruption was an amber day it is now held to the whole-session standard:
     // a weight handed back after an amber session this script does not read as done in full is a rule break.
     // Counted as well, measure only: what the one interruption was, and how many of the amber ones had something else
     // go wrong on another day in between (a session missed, eased, cut short or left open), which the newer return
     // would refuse.
     if(advice.suggestion?.kind==='repeat-interruption'&&advice.benchmarkDate){
      const amberDays=[],stopped=[];let otherTrouble=0,missedVisits=0,notInFull=0,notScheduled=0,notNormal=0;
      {const R0=recordOn(l,advice.benchmarkDate),q0=anySessionOn(l,advice.benchmarkDate);if(R0&&!wholeSessionMet(R0))notInFull++;if(R0&&(!q0||q0.id!==R0.id))notScheduled++;}
      for(let d=addDays(advice.benchmarkDate,1);d<date;d=addDays(d,1)){const r=recordOn(l,d),has=r?.dose.blocks.some(x=>x.id===b.id),q=anySessionOn(l,d);
       if(q&&!r)missedVisits++;
       if(r&&!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'))notNormal++;
       if(r&&(!q||q.id!==r.id))notScheduled++;
       if(r&&r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&!wholeSessionMet(r))notInFull++;
       if(r&&has&&r.readiness==='Y'&&r.dose.actualDose==='reduced'&&r.status==='completed')amberDays.push(r);else if(r&&has&&r.status==='stopped')stopped.push(r);
       else if(q&&!r||r&&!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'))otherTrouble++;}
      const o=T.guides.olderRuleRepeatAfterAnAmberDay,kind=amberDays.length===1&&!stopped.length?'an amber day':stopped.length===1&&!amberDays.length?'a session cut short for time or tiredness':'a missed session';
      T.guides.olderRuleRepeatByInterruption[kind]=(T.guides.olderRuleRepeatByInterruption[kind]||0)+1;
      if(amberDays.length===1){o.given++;if(wholeSessionMet(amberDays[0]))o.amberSessionDoneInFull++;else{o.amberSessionNotDoneInFull++;bad('older rule: weight handed back after an amber session not done in full',{who,date,id:b.id});}
       if(otherTrouble)o.withSomethingElseWrongOnAnotherDayInBetween++;}
      // (round 6) after an amber day or a session cut short, the older rule is held to every day in between as well:
      // no other session missed, eased, cut short or left open, every other logged session done in full (the
      // benchmark's too) and every record the scheduled session of its day. After ONE missed session of the lift:
      // no more than two scheduled sessions missed in all (this script's own number), counted here by how many.
      // OWNER'S DECISION B (1 January 2027): after an AMBER day, one other scheduled session left unlogged is rest. A
      // second one is not, and nothing else may be wrong. After a session cut short the rule is as strict as before.
      if(kind!=='a missed session'){const e=T.guides.olderRuleRepeatEveryDayRead[kind]??={given:0,withNothingElseWrongOnAnyDay:0,withOneOtherSessionMissedAsRest:0};e.given++;
       const restAllowed=kind==='an amber day'?1:0,otherThanMissed=otherTrouble-missedVisits;
       if(missedVisits>restAllowed||otherThanMissed||notInFull||notScheduled)bad('older rule: weight handed back after '+kind+' with something else wrong on another day',{who,date,id:b.id,missedVisits,otherThanMissed,notInFull,notScheduled});
       else if(missedVisits)e.withOneOtherSessionMissedAsRest++;else e.withNothingElseWrongOnAnyDay++;}
      else{const k=missedVisits<=1?'that session only':missedVisits===2?'one other session missed as well':'two or more other sessions missed as well';T.guides.olderRuleRepeatAfterAMissedSessionByVisitsMissed[k]=(T.guides.olderRuleRepeatAfterAMissedSessionByVisitsMissed[k]||0)+1;
       if(missedVisits>2)bad('older rule: weight handed back after a missed session with more than two scheduled sessions missed',{who,date,id:b.id,missedVisits});
       if(notNormal||notInFull||notScheduled)bad('older rule: weight handed back after a missed session with another session eased, cut short, left open or not done in full',{who,date,id:b.id,notNormal,notInFull,notScheduled});}
     }
     // the athletes who are new to training are one group of their own on every axis but equipment (their label has fewer parts)
     const fresh=sp[1]==='new to training';
     for(const [axis,key] of [['equipment',sp[0]],['hardSparDensity',sp[1]],['minutes',fresh?'new to training':sp[5]],['goal',fresh?'new to training':sp[3]],['experience',fresh?'new to training':sp[4]]]){const z=(T.splits[axis]??={})[key]??={eligible:0,progressionNumber:0,repeat:0,ceiling:0,calibration:0,kinds:{},stillSilent:{}};z.eligible++;if(advice.suggestion)z.kinds[advice.suggestion.kind]=(z.kinds[advice.suggestion.kind]||0)+1;else if(!G){const why=advice.context||'first-record';z.stillSilent[why]=(z.stillSilent[why]||0)+1;}if(num)z.progressionNumber++;else if(!advice.suggestion&&(G?.kind==='return-repeat'||G?.kind==='return-repeat-amber'))z.repeat++;else if(!advice.suggestion&&G?.kg>0)z.ceiling++;else if(!advice.suggestion&&G)z.calibration++;}}
    if(elig){T.eligibleLiftSessions++;
     for(const g of cohorts){g.eligible++;if(advice.suggestion){if(advice.suggestion.kg>0||advice.suggestion.targetReps)g.numeric++;g.kinds[advice.suggestion.kind]=(g.kinds[advice.suggestion.kind]||0)+1;}else{const k=advice.context||'first-record';g.silent[k]=(g.silent[k]||0)+1;}}
     {const F=T.adviceBy.timesAWeek[timesAWeek(b.id)]??={eligible:0,withANumber:0,kinds:{},silent:{}};F.eligible++;if(advice.suggestion){if(advice.suggestion.kg>0||advice.suggestion.targetReps)F.withANumber++;F.kinds[advice.suggestion.kind]=(F.kinds[advice.suggestion.kind]||0)+1;}else{const why=advice.context||'first-record or no reason';F.silent[why]=(F.silent[why]||0)+1;}}
     if(advice.suggestion){const kk=advice.suggestion.kg>0||advice.suggestion.targetReps?'number':'words only';T.eligibleWithANumber+=kk==='number'?1:0;T.eligibleKinds[advice.suggestion.kind]=(T.eligibleKinds[advice.suggestion.kind]||0)+1;}
     else{const why=advice.context||(Object.values(l.sessions).some(r=>r.date<date&&r.dose.blocks.some(x=>x.id===b.id))?'(silent, no reason given)':'first-record');T.eligibleSilentByReason[why]=(T.eligibleSilentByReason[why]||0)+1;
      // Could a plain repeat have been offered? The last clean, green, normal-week record of this exact prescription,
      // no more than 14 days old, with nothing since but missed sessions, easier (amber/red) days, sessions cut short
      // for time or tiredness, or clean recovery-week work. Any pain or illness stop, or any failed set, rules it out.
      let found=null,why2=null,gaps={missed:0,easier:0,short:0,recovery:0,otherDose:0};
      for(let d=addDays(date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
       const due=scheduledOn(l,d,b.id),r=recordOn(l,d),rb=r?.dose.blocks.find(x=>x.id===b.id);
       if(!due&&!rb)continue;
       if(!r||!rb){gaps.missed++;continue;}
       if(r.stopReason==='pain'||r.stopReason==='illness'){why2='pain or illness';break;}
       const rows=rowsOf(r,b.id),failed=rows.some(x=>x.completed&&rb.reps&&(x.reps<rb.reps[0]||(rb.effort?.method==='rir'&&Number.isFinite(x.rir)&&x.rir<rb.effort.min)));
       if(failed){why2='a failed set';break;}
       if(r.readiness!=='G'||r.dose.actualDose!=='normal'){gaps.easier++;continue;}
       if(r.status!=='completed'){gaps.short++;continue;}
       if(r.dose.phase==='recovery'){gaps.recovery++;continue;}
       if(!same(dose(rb),dose(planned))){gaps.otherDose++;continue;}
       if(r.plan?.id!==day.plan?.id){why2='another plan';break;}
       if(rows.length===rb.sets&&rows.every(x=>x.completed&&x.weight>0&&x.weight===rows[0].weight&&x.reps===rows[0].reps&&x.reps<=planned.reps[1]))found=r.date;else why2='uneven sets';
       break;
      }
      if(found){T.plainRepeatPossible++;const g=Object.entries(gaps).filter(([,n])=>n).map(([k])=>k).join('+')||'nothing in between';T.plainRepeatWhatWasInBetween[g]=(T.plainRepeatWhatWasInBetween[g]||0)+1;}
     }}
    const green=readiness==='G'&&day.session.phase!=='recovery';if(green)T.greenNormalExposures++;
    if(advice.suggestion){T.adviceWithANumber++;T.byKind[advice.suggestion.kind]=(T.byKind[advice.suggestion.kind]||0)+1;if(!OLD)check(l,day,date,planned,readiness,advice,who);}
    else if(green){const why=advice.context||'(no reason given)';T.silentByReason[why]=(T.silentByReason[why]||0)+1;
     if(same(dose(b),dose(planned))&&['double-progression'].includes(planned.progression)&&loaded){const clean=cleanRecord(l,day,date,planned);if(clean){T.appSilentWhereACleanRecordExists++;if(T.silentExamples.length<6)T.silentExamples.push({who,date,id:b.id,reason:why,cleanRecordOn:clean});}
      else{const again=repeatAvailable(l,day,date,planned);if(again){T.appSilentWhereAnExactRepeatWasAvailable++;if(T.missedRepeatExamples.length<6)T.missedRepeatExamples.push({who,date,id:b.id,reason:why,repeatOf:again});}}}}
   }
   // What this athlete then actually does.
   // ALIGN_DRAWS=1: the "does the athlete follow the advice" draw is taken whether or not there is advice, so two trees
   // that give advice on different days still meet the same missed days, amber days and stops. Compare-only.
   const s=advice?.suggestion,u=(ALIGN_DRAWS||s)?rnd():1,follow=!!s&&u<persona.obey,prev=last[b.id];
   let w=loaded?(prev?.w??(b.id==='back-squat'?60:b.id==='bench'?50:b.id==='trap-deadlift'?80:20)):0,reps=prev?.reps??b.reps[0];
   if(follow){if(s.kg!=null)w=s.kg;if(s.targetReps)reps=s.targetReps;else if(UP.includes(s.kind)||s.kind==='compare-boundary-increase')reps=b.reps[0];}
   // a ceiling is followed as often as any other advice: the athlete loads the ceiling and does the reps it names
   const gd=!s&&!OLD&&advice?.guide?.kg>0?advice.guide:null,followGuide=!!gd&&u<persona.obey;
   if(followGuide){w=gd.kg;reps=gd.targetReps;T.guides.followed++;}
   else if(!followGuide&&loaded&&!persona.steady&&rnd()<0.3)w=Math.max(2,Math.round(w*pick([0.9,1,1,1.05,1.2])*2)/2);
   if(!follow&&!followGuide&&!persona.steady)reps=Math.max(1,reps+pick([-2,-1,0,0,1,1,2]));
   // A recovery week is one lighter week. The athlete's working weight, the one they go back to when the app is silent,
   // is not the lighter week's weight. (Before these guides nothing in a recovery week was lighter, so nothing changes there.)
   const keepWorkingWeight=followGuide&&gd.kind==='recovery-load'&&prev;
   if(persona.steady)reps=Math.max(b.reps[0],Math.min(b.reps[1],reps));
   for(let i=0;i<b.sets;i++){
    const messy=rnd()<persona.sloppy,fail=rnd()<persona.sloppy/2;
    l=L.logAdaptiveSet(l,rec.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(loaded?(messy?w+2:w):0),reps:Math.max(1,fail?Math.max(1,b.reps[0]-2):reps),rir:b.effort?.method==='rir'?Math.max(0,Math.min(10,fail?0:b.effort.min+persona.strong-Math.floor(rnd()*3))):null,completed:true});
   }
   if(loaded&&planned&&!(b.id in first))first[b.id]=w;
   if(!keepWorkingWeight)last[b.id]={w,reps};
   // TRACE_FILE=<path>: one line for every loaded lift the athlete does, to find where two trees first part. Diagnostic only.
   if(TRACE&&loaded&&planned)TRACE.push([who,b.id,date,day.session.phase,b.sets+'x'+b.reps.join('-'),readiness,s?.kind??('silent:'+(advice?.context??'')),s?.kg??'',s?.targetReps??'',follow?'followed':'own',w,reps,stopAt>bi?'session stopped later':''].join('\t'));
  }
  rnd=main;
  if(!stopped){try{l=L.completeAdaptiveSession(l,rec.id);}catch{}}
  ledger=l;
 }
 const O=T.outcome;
 for(const id of Object.keys(first)){const d=last[id].w-first[id];O.lifts++;O.kg+=d;O.pctSum+=d/first[id];if(d>0)O.heavier++;if(d<0)O.lighter++;
  for(const g of cohorts){g.lifts++;g.kg+=d;if(d>0)g.heavier++;if(d<0)g.lighter++;if(['back-squat','trap-deadlift','goblet','db-rdl','rear-foot-split'].includes(id)){g.mainLeg++;g.mainLegKg+=d;}}
  for(const [dim,key] of [['kit',who.split(' / ')[0]],['gymDays',raw.days.length+' gym days'],['timesAWeek',timesAWeek(id)]]){const B=T.outcomeBy[dim][key]??={lifts:0,heavier:0,kg:0};B.lifts++;B.kg+=d;if(d>0)B.heavier++;}
  const L=T.outcomeByLift[id]??={lifts:0,heavier:0,kg:0};L.lifts++;L.kg+=d;if(d>0)L.heavier++;
  if(['back-squat','trap-deadlift','goblet','db-rdl','rear-foot-split'].includes(id)){O.mainLeg++;O.mainLegKg+=d;O.mainLegPctSum+=d/first[id];if(d>0)O.mainLegHeavier++;if(d<0)O.mainLegLighter++;}}
}
let n=0;
const SHORT_PANEL=process.env.CYCLE9_SHORT_PANEL==='1';
if(SHORT_PANEL){
 const regimes=[['no combat',{},{}],['two hard + moderate',{tue:'hard',thu:'hard',sat:'moderate'},{tue:90,thu:90,sat:60}],['three hard',{mon:'hard',wed:'hard',fri:'hard'},{mon:90,wed:90,fri:90}],['three hard alt',{tue:'hard',thu:'hard',sat:'hard'},{tue:90,thu:90,sat:90}]];
 for(const [kit,equipment] of Object.entries(kits))for(const [label,combat,combatMinutes] of regimes)for(const days of [['mon','wed'],['tue','fri'],['mon','sat']])for(const priority of ['balanced','strength','power','engine','physique'])for(const experience of ['some','experienced'])for(const minutes of [30,45,60])for(const seed of [1,2,3]){
  n++;if(process.env.CYCLE9_SHORT_LIMITED_ADJUSTABLE==='1'&&kit!=='dumbbells and bench')continue;run({id:'short-'+n,version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes},n*7919+seed+SEED_OFFSET,[kit,label,days.join('+'),priority,experience,minutes,'seed '+seed].join(' / '));
 }
}else{
for(const [kit,equipment] of Object.entries(kits))for(const [combat,combatMinutes] of combats)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90])for(const seed of [1,2,3]){
 n++;run({id:'hostile-'+n,version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes},n*7919+seed+SEED_OFFSET,[kit,Object.keys(combat).length+' combat days',days.join('+'),priority,experience,minutes,'seed '+seed].join(' / '));
}
for(const [kit,equipment] of Object.entries(kits))for(const days of [['mon','thu'],['mon','wed','sat']])for(const minutes of [30,45,60])for(const seed of [1,2,3,4]){
 n++;run({id:'hostile-'+n,version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority:'balanced',experience:'new',equipment,combat:{},combatMinutes:{}},n*7919+seed+SEED_OFFSET,[kit,'new to training',days.join('+'),minutes,'seed '+seed].join(' / '));
}
}
if(TRACE)writeFileSync(process.env.TRACE_FILE,TRACE.join('\n')+'\n');
const git=(...a)=>{try{return execFileSync('git',['-C',repo,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const pct=(a,b)=>b?Math.round(1000*a/b)/10:null,O=T.outcome,K=T.eligibleKinds;
// The figures to compare between two trees. "Plain repeat possible" is this script's own reading of silent sessions where
// the last clean record of the same prescription could simply have been repeated (see the comment where it is counted).
const cycle8Counts=T.cycle8||null;
const summary={athlete:ORDINARY?'ordinary (--ordinary)':'hostile (default)',eligibleLiftSessions:T.eligibleLiftSessions,withANumberPct:pct(T.eligibleWithANumber,T.eligibleLiftSessions),
 loadIncreasesAskedFor:(K.increase||0)+(K['trial-increase']||0),liftsEndingHeavierPct:pct(O.heavier,O.lifts),liftsEndingLighter:O.lighter,totalKgGained:Math.round(O.kg),
 mainLegLiftsEndingHeavierPct:pct(O.mainLegHeavier,O.mainLeg),mainLegKgGained:Math.round(O.mainLegKg),
 silentButAPlainRepeatWasPossiblePct:pct(T.plainRepeatPossible,T.eligibleLiftSessions),withANumberIfThoseWereOfferedPct:pct(T.eligibleWithANumber+T.plainRepeatPossible,T.eligibleLiftSessions),
 // Cycle 10, counted apart: a weight ceiling under the last clean weight; a guided first session with no weight; and both with the progression numbers
 withAPlainRepeatAfterRestPct:pct(T.guides.eligibleWithARepeat,T.eligibleLiftSessions),withAnAmberDayRepeatPct:pct(T.guides.eligibleWithAnAmberRepeat,T.eligibleLiftSessions),withAMeasureOnlyBroaderAmberRepeatPct:pct(T.guides.eligibleWithAMeasureOnlyAmberRepeat,T.eligibleLiftSessions),olderRuleRepeatAfterAnAmberDay:T.guides.olderRuleRepeatAfterAnAmberDay,olderRuleRepeatByWhatTheOneInterruptionWas:T.guides.olderRuleRepeatByInterruption,plainRepeatAndRecoveryCeiling_unrelatedDaysNotRead:T.guides.unrelatedDaysNotRead,plainRepeatAndRecoveryCeiling_byWhatTheUnrelatedDaysHeld:T.guides.unrelatedDaysByWhatTheyHeld,olderRuleRepeatAfterAnAmberDayOrAStop_everyDayRead:T.guides.olderRuleRepeatEveryDayRead,olderRuleRepeatAfterAMissedSession_byVisitsMissed:T.guides.olderRuleRepeatAfterAMissedSessionByVisitsMissed,recoveryWeekNoNumberGuideInPlaceOfACeiling:T.guides.recoveryNoNumberGuideInPlaceOfACeiling,amberDayRepeatByHowOftenTheLiftComesRound:T.guides.amberRepeatByTimesAWeek,withACeilingPct:pct(T.guides.eligibleWithACeiling,T.eligibleLiftSessions),withGuidedCalibrationPct:pct(T.guides.eligibleWithCalibration,T.eligibleLiftSessions),
 withALimitPct:pct(T.guides.eligibleWithALimit,T.eligibleLiftSessions),withAWeightPct:pct(T.eligibleWithANumber+T.guides.eligibleWithARepeat+T.guides.eligibleWithAnAmberRepeat+T.guides.eligibleWithAMeasureOnlyAmberRepeat+T.guides.eligibleWithACeiling+T.guides.eligibleWithALimit,T.eligibleLiftSessions),withAWeightOrGuidedCalibrationPct:pct(T.eligibleWithANumber+T.guides.eligibleWithARepeat+T.guides.eligibleWithAnAmberRepeat+T.guides.eligibleWithAMeasureOnlyAmberRepeat+T.guides.eligibleWithACeiling+T.guides.eligibleWithCalibration,T.eligibleLiftSessions),
 recoveryWeekLiftsWithACeilingPct:pct(T.guides.recoveryWithACeiling,T.guides.recoveryLiftSessions),guidesChecked:T.guides.checked};
const result={note:'Claude Cycle 7 '+(ORDINARY?'ordinary-athlete measure':'hostile-athlete check')+' of the load and rep advice. Invented athletes. No programme is changed by this script.',source:git('rev-parse','HEAD'),cycle9RepeatPaths:[...C9_PATHS],cycle9ShortPanel:SHORT_PANEL,compareOnlySwitches:MEASURE.length?MEASURE:'none: this is what the app builds',compareOnlyExtraRepAfterMiss:COMPARE_EXTRA_REP,alignedDraws:ALIGN_DRAWS,alignedClearDaySupport:ALIGN_CLEAR_DAY_SUPPORT,clearDaySwitchOnForEveryAthlete:CLEAR_DAY_SUPPORT_ON,compareOnlyStepAcrossRecoveryWeek:COMPARE_BOUNDARY_STEP,compareOnlyAmberReturn:MEASURE_AMBER_RETURN,comparedAtEveryDecisionWith:process.env.COMPARE_ROOT?(()=>{try{return execFileSync('git',['-C',resolve(process.env.COMPARE_ROOT),'rev-parse','HEAD'],{encoding:'utf8'}).trim();}catch{return process.env.COMPARE_ROOT;}})():null,
 safetyRulesApplied:OLD?'no: this tree is from before Cycle 7 and has no adaptiveProgressionAdvice, so it is measured only':'yes',totalViolations:Object.values(T.violations).reduce((a,b)=>a+b,0),summary,...T};
if(OUT_FILE)writeFileSync(OUT_FILE,JSON.stringify(result,null,1));
console.log(JSON.stringify({...result,examples:result.examples.slice(0,4),silentExamples:result.silentExamples.slice(0,4),missedRepeatExamples:result.missedRepeatExamples.slice(0,4)},null,1));

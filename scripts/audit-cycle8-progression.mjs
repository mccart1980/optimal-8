// Cycle 8 audit, based on Claude’s Cycle 7 cross-audit.
// SEED_SET=0..7 sets the reproducible seed offset.
// COMPARE_T3=1 tests an extra rep after one miss with two clean same-load records.
// COMPARE_EXTRA=1 tests the broader repeat-only lane. Neither changes app advice. A hostile athlete, to test the safety barriers on load and rep advice.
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
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
register('data:text/javascript,'+encodeURIComponent(`import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';
export async function resolve(specifier,context,next){if(specifier.endsWith('?raw')){const r=await next(specifier.slice(0,-4),context);return {...r,url:r.url+'?raw',shortCircuit:true};}return next(specifier,context);}
export async function load(url,context,next){if(url.endsWith('?raw'))return {format:'module',shortCircuit:true,source:'export default '+JSON.stringify(await readFile(fileURLToPath(url.slice(0,-4)),'utf8'))};return next(url,context);}`));
const root=resolve(process.env.ENGINE_ROOT||new URL('..',import.meta.url).pathname);
const engine=await import(pathToFileURL(root+'/src/adaptive-ledger.js'));
const COMPARE_T3=process.env.COMPARE_T3==='1',COMPARE_EXTRA=process.env.COMPARE_EXTRA==='1';
if(COMPARE_T3&&COMPARE_EXTRA)throw Error("Select only one compare-only policy.");
// Measure a proposed next-rep policy without adding it to any app export.
const comparison=(l,id,date,b,o)=>{const a=engine.adaptiveProgressionAdvice(l,id,date,b,o);return COMPARE_T3?compareMissedRep(l,date,b,a):COMPARE_EXTRA?compareExtra(l,date,b,o,a):a;};
const L=COMPARE_T3||COMPARE_EXTRA?{...engine,adaptiveProgressionAdvice:comparison,adaptiveProgression:(l,id,date,b,o)=>comparison(l,id,date,b,o).suggestion}:engine;
// A tree from before Cycle 7 has no adaptiveProgressionAdvice. It can still be MEASURED (ordinary athlete, outcomes) with
// its older function, for a before-and-after. The safety rules below are written for the Cycle 7 advice and are not
// applied to such a tree; the result says so.
const OLD=!L.adaptiveProgressionAdvice;
const ARGS=process.argv.slice(2),ORDINARY=ARGS.includes('--ordinary')||['ordinary','typical'].includes(process.env.PERSONA),OUT_FILE=ARGS.find(a=>!a.startsWith('--'));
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
 const s=advice.suggestion,id=planned.id,R=recordOn(ledger,advice.benchmarkDate),step=s.kind==='boundary-rep';T.repeatsChecked++;if(step)T.boundaryRepSteps=(T.boundaryRepSteps||0)+1;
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
 if(s.kg!==rows[0]?.weight||s.targetReps!==rows[0]?.reps+(step?1:0))bad('repeat: advice did not reproduce load and the permitted rep count',{who,date,id,advice:[s.kg,s.targetReps],done:rows.map(x=>[x.weight,x.reps])});
 const hazard=r=>r&&(r.readiness==='R'||r.readiness==='ill'||r.dose.actualDose==='hold'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason));
 const origin=scheduledOn(ledger,R.date,id);
 if(step&&(!same(R.plan,day.plan)||!origin||R.id!==origin.session.id||!same(exactDose(rb),exactDose(planned))||!same(exactDose(origin.block),exactDose(rb))||planned.loadingIntent&&R.dose.kind!==day.session.kind||planned.effort?.method!=='rir'||s.targetReps>hi||rows.some(x=>!Number.isFinite(x.rir)||x.rir<planned.effort.min+1)||hazard(R)))bad('boundary rep: source or reserve not eligible',{who,date,id});
 let recovery=0,boundary=R.plan?.version!==day.plan?.version||R.dose.phase!==day.session.phase||R.dose.kind!==day.session.kind;
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const due=scheduledOn(ledger,d,id),r=recordOn(ledger,d),b=r?.dose.blocks.find(x=>x.id===id);
  if(step&&hazard(r))bad('boundary rep: crossed recorded symptom or red/hold barrier',{who,date,id,on:d});
  if(!due&&!b)continue;
  if(!due){bad('repeat: crossed a recorded exposure that was not scheduled',{who,date,id,on:d});continue;}
  if(!r||!b){bad('repeat: crossed a scheduled session with this lift that has no record or dropped the lift',{who,date,id,on:d,oldPlan:due.plan.version!==day.plan.version});continue;}
  if(due.session.phase!=='recovery'){bad('repeat: crossed an ordinary (non-recovery) exposure',{who,date,id,on:d});continue;}
  if(!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&same(dose(b),dose(due.block))&&cleanSets(r,b,id)))bad('repeat: crossed a recovery session that was stopped, reduced, changed or failed',{who,date,id,on:d,status:r.status,readiness:r.readiness});
  if(step&&(!same(r.plan,day.plan)||r.id!==due.session.id||!same(exactDose(due.block),exactDose(b))))bad('boundary rep: recovery exposure not exact active plan',{who,date,id,on:d});
  recovery++;boundary=true;
 }
 if(step&&!recovery)bad('boundary rep: no completed recovery exposure',{who,date,id});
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
 checksMade:0,interruptionKinds:{},repeatsChecked:0,repeatsWithNoBoundary:0,violations:{},examples:[],appSilentWhereACleanRecordExists:0,silentExamples:[],appSilentWhereAnExactRepeatWasAvailable:0,missedRepeatExamples:[],
 // Measured for every run, and the point of --ordinary. An "eligible lift session" is a green, normal-week session of a
 // loaded lift on double progression at the planned prescription: the sessions where a weight or rep number could appear.
 eligibleLiftSessions:0,eligibleWithANumber:0,eligibleKinds:{},eligibleSilentByReason:{},plainRepeatPossible:0,plainRepeatWhatWasInBetween:{},
 // Outcome: each loaded lift's last logged weight against its first, per athlete. Main leg lifts are back squat, trap-bar
 // deadlift, goblet squat, dumbbell Romanian deadlift and rear-foot-elevated split squat.
 outcome:{lifts:0,heavier:0,lighter:0,kg:0,mainLeg:0,mainLegHeavier:0,mainLegLighter:0,mainLegKg:0,pctSum:0,mainLegPctSum:0}};
const bad=(kind,detail)=>{T.violations[kind]=(T.violations[kind]||0)+1;if(T.examples.length<12)T.examples.push({kind,...detail});};
// Added for Cycle 8: independently walk effective dates between origin
// and target. Interrupted advice must only repeat (or lower) previous reps.
const exactDose=b=>[...dose(b),b.progression,b.coarseBridge??false,b.fixedDumbbellBridge??false];
// A separate, deliberately stricter comparison lane: the existing T1
// repeat must be due to exactly one unlogged scheduled exposure, with two
// preceding clean, exact matching normal sessions at the same weight,
// sufficient extra reserve, no other interrupted exposure, and room for
// one rep within today's existing prescribed range. No app code uses it.
const identityDose=b=>[b.id,b.variant??null,b.kind,b.unilateral??false,b.unloaded??false,b.loadingIntent??null];
const hardStop=r=>r&&(r.readiness==='R'||r.readiness==='ill'||['hold','recovery'].includes(r.dose.actualDose)&&r.dose.phase!=='recovery'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason));
// Comparative only: one interrupted different prescribed dose of same lift
// and loading role, OR wholly completed planned recovery and clean normal
// other-dose exposures. No new advice for red/symptoms/unknown/multiple.
function compareExtra(l,date,b,o,a){
 if(a.suggestion||o?.readiness!=='G'||!['missing-log','reduced-or-incomplete','phase-change','planned-recovery','different-dose'].includes(a.context)||b.unloaded||b.progression!=='double-progression'||b.effort?.method!=='rir'||!b.reps)return a;
 const day=engine.adaptiveDay(l,date);if(!day.session||day.session.phase==='recovery')return a;
 let gap=null,recovery=0,other=0,priorRows=[];
 for(let d=addDays(date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
  const p=scheduledOn(l,d,b.id),r=recordOn(l,d),rb=r?.dose.blocks.find(x=>x.id===b.id);
  if(hardStop(r))return a;if(!p&&!rb)continue;
  if(!p||p.plan.version!==day.plan.version||p.plan.id!==day.plan.id||!same(p.plan.coachSource,day.plan.coachSource)||!same(identityDose(p.block),identityDose(b))||b.loadingIntent&&p.session.kind!==day.session.kind)return a;
  if(r&&(!same(r.plan,day.plan)||r.id!==p.session.id||r.dose.phase!==p.session.phase||r.dose.kind!==p.session.kind||!rb||!same(identityDose(rb),identityDose(b))))return a;
  if(r?.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'){
    if(!same(exactDose(rb),exactDose(p.block))||!cleanSets(r,rb,b.id))return a;
    if(p.session.phase==='recovery'){recovery++;continue;}
    if(!same(exactDose(rb),exactDose(b))){other++;continue;}
    const rows=rowsOf(r,b.id);if(!rows.every((x,i)=>x.index===i)||rows.some(x=>x.reps<b.reps[0]))return a;
    const lane=gap&&gap.other&&!recovery&&p.session.phase===day.session.phase?'compare-different-gap':!gap&&recovery&&other?'compare-clean-recovery-other':null;
    if(!lane||gap&&gap.lower&&priorRows.some(x=>x.weight<rows[0].weight))return a;
    return {suggestion:{kind:lane,kg:rows[0].weight,targetReps:Math.min(b.reps[1],...rows.map(x=>x.reps))},benchmarkDate:r.date,context:null};
  }
  if(gap||recovery||p.session.phase!==day.session.phase||same(exactDose(p.block),exactDose(b)))return a;
  if(!r){gap={other:true,lower:false};continue;}
  const amber=r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced',stopped=r.status==='stopped'&&['time','fatigue'].includes(r.stopReason)&&['G','Y'].includes(r.readiness)&&['normal','reduced'].includes(r.dose.actualDose);
  if(!amber&&!stopped||!rb.reps||rb.effort?.method!=='rir')return a;
  const rows=rowsOf(r,b.id);if(amber&&rows.length!==rb.sets||rows.some((x,i)=>!x.completed||x.index!==i||!(x.weight>0)||x.weight!==rows[0].weight||x.reps<rb.reps[0]||!Number.isFinite(x.rir)||x.rir<rb.effort.min))return a;
  gap={other:true,lower:stopped};priorRows=rows;
 }
 return a;
}
function checkExtra(l,day,date,b,a,who){
 const fail=what=>bad('extra compare: '+what,{who,date,id:b.id,benchmark:a.benchmarkDate});
 const R=recordOn(l,a.benchmarkDate),p=R&&scheduledOn(l,R.date,b.id),rb=R?.dose.blocks.find(x=>x.id===b.id),rows=R?rowsOf(R,b.id):[];
 if(!R||!p||!rb||!same(exactDose(rb),exactDose(b))||!same(exactDose(p.block),exactDose(b))||R.readiness!=='G'||R.status!=='completed'||R.dose.actualDose!=='normal'||!same(R.plan,day.plan)||R.dose.phase==='recovery'||!cleanSets(R,rb,b.id)||daysBetween(R.date,date)>14||b.loadingIntent&&R.dose.kind!==day.session.kind){fail('no matching origin');return;}
 if(a.suggestion.kg!==rows[0].weight||a.suggestion.targetReps>b.reps[1]||rows.some(x=>x.reps<a.suggestion.targetReps))fail('increase');
 let gaps=0,recoveries=0,others=0;
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const p=scheduledOn(l,d,b.id),r=recordOn(l,d),rb=r?.dose.blocks.find(x=>x.id===b.id);
  if(hardStop(r)){fail('symptom/red');continue;}if(!p&&!rb)continue;
  if(!p||!same(identityDose(p.block),identityDose(b))||p.plan.version!==day.plan.version||p.plan.id!==day.plan.id||b.loadingIntent&&p.session.kind!==day.session.kind){fail('wrong planned lift or role');continue;}
  if(r&&(!same(r.plan,day.plan)||r.id!==p.session.id||r.dose.phase!==p.session.phase||r.dose.kind!==p.session.kind||!rb||!same(identityDose(rb),identityDose(b)))){fail('wrong actual lift or role');continue;}
  if(r?.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'){
   if(!same(exactDose(rb),exactDose(p.block))||!cleanSets(r,rb,b.id)){fail('unclean record');continue;}
   if(p.session.phase==='recovery')recoveries++;else if(!same(exactDose(rb),exactDose(b)))others++;else fail('newer exact dose');
   continue;
  }
  gaps++;if(p.session.phase!==day.session.phase||same(exactDose(p.block),exactDose(b)))fail('interrupted wrong phase or identical');
  if(r){const amber=r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced',stopped=r.status==='stopped'&&['time','fatigue'].includes(r.stopReason)&&['G','Y'].includes(r.readiness)&&['normal','reduced'].includes(r.dose.actualDose),rr=rowsOf(r,b.id);if(!amber&&!stopped||!rb.reps||rb.effort?.method!=='rir'||amber&&rr.length!==rb.sets||rr.some(x=>!x.completed||!(x.weight>0)||x.weight!==rr[0].weight||x.reps<rb.reps[0]||!Number.isFinite(x.rir)||x.rir<rb.effort.min||stopped&&x.weight<a.suggestion.kg))fail('unclean interruption');}
 }
 if(a.suggestion.kind==='compare-different-gap'&&(gaps!==1||recoveries||R.dose.phase!==day.session.phase))fail('bad gap lane');
 if(a.suggestion.kind==='compare-clean-recovery-other'&&(gaps||!recoveries||!others))fail('bad recovery lane');
}
function compareMissedRep(l,date,b,a){
 const s=a.suggestion;if(s?.kind!=='repeat-interruption'||!b.reps||s.targetReps>=b.reps[1])return a;
 const R=recordOn(l,a.benchmarkDate),today=engine.adaptiveDay(l,date),matching=r=>r&&r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&same(r.plan,today.plan)&&r.dose.phase===today.session.phase&&(!b.loadingIntent||r.dose.kind===today.session.kind)&&r.dose.blocks.some(x=>x.id===b.id&&same(exactDose(x),exactDose(b)))&&cleanSets(r,b,b.id)&&rowsOf(r,b.id).every(x=>x.weight===s.kg&&x.rir>=b.effort.min+1);
 if(!matching(R))return a;
 let misses=0;
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(l,d),p=scheduledOn(l,d,b.id);if(!p&&!r?.dose.blocks.some(x=>x.id===b.id))continue;
  if(!p||r||!same(exactDose(p.block),exactDose(b)))return a;misses++;
 }
 if(misses!==1)return a;
 for(let d=addDays(R.date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
  const r=recordOn(l,d),p=scheduledOn(l,d,b.id);
  if(r&&(r.readiness==='R'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason)))return a;
  if(!p&&!r?.dose.blocks.some(x=>x.id===b.id))continue;
  if(!p||!matching(r))return a;
  return {...a,suggestion:{...s,kind:'compare-missed-rep',targetReps:s.targetReps+1}};
 }
 return a;
}
function checkInterrupted(l,day,date,b,a,who){
 const s=a.suggestion,id=b.id,R=recordOn(l,a.benchmarkDate),origin=R&&scheduledOn(l,R.date,id),rb=R?.dose.blocks.find(x=>x.id===id),rows=R?rowsOf(R,id):[];
 const fail=(what,on)=>bad('interruption: '+what,{who,date,id,on,benchmark:a.benchmarkDate});
 if(!R||!origin||!rb||R.status!=='completed'||R.readiness!=='G'||R.dose.actualDose!=='normal'||!same(R.plan,day.plan)||origin.session.phase!==day.session.phase||R.dose.phase!==day.session.phase||!same(exactDose(rb),exactDose(b))||!same(exactDose(origin.block),exactDose(b))||b.loadingIntent&&R.dose.kind!==day.session.kind||daysBetween(R.date,date)>14||!cleanSets(R,rb,id)){fail('no eligible clean exact same-role benchmark');return;}
 if(s.kg!==rows[0].weight||s.targetReps< b.reps[0]||s.targetReps>Math.min(b.reps[1],...rows.map(x=>x.reps+(s.kind==='compare-missed-rep'?1:0))))fail('changed weight or asked for higher reps');
 let gaps=[];
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){
  const r=recordOn(l,d),p=scheduledOn(l,d,id),actual=r?.dose.blocks.find(x=>x.id===id);
  if(r&&(r.readiness==='R'||r.readiness==='ill'||r.dose.actualDose==='hold'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason)))fail('red or symptom barrier',d);
  if(!p&&!actual)continue;
  if(!p||p.session.phase!==day.session.phase||p.plan.version!==day.plan.version||b.loadingIntent&&p.session.kind!==day.session.kind){fail('crossed wrong plan, day or role',d);continue;}
  if(r&&(!same(r.plan,day.plan)||r.id!==p.session.id||r.dose.phase!==p.session.phase||r.dose.kind!==p.session.kind)){fail('record/calendar disagree',d);continue;}
  if(r?.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'){
   if(!actual||!same(exactDose(actual),exactDose(p.block))||!cleanSets(r,actual,id)||same(exactDose(actual),exactDose(b)))fail('crossed failed or newer matching normal lift',d);
   continue;
  }
  if(!same(exactDose(p.block),exactDose(b)))fail('interrupted prescription differs',d);
  if(!r){gaps.push('missed');continue;}
  const amber=r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced',stopped=r.status==='stopped'&&['time','fatigue'].includes(r.stopReason)&&['G','Y'].includes(r.readiness)&&['normal','reduced'].includes(r.dose.actualDose);
  if(!amber&&!stopped){fail('interruption was not allowable',d);continue;}
  const rr=rowsOf(r,id);
  if(!actual||!actual.reps||rr.some((x,i)=>x.index!==i||!x.completed||!(x.weight>0)||x.weight!==rr[0].weight||x.reps<actual.reps[0]||!Number.isFinite(x.rir)||x.rir<actual.effort.min||stopped&&x.weight<s.kg)||amber&&rr.length!==actual.sets)fail('crossed failed, unconfirmed or lower stopped sets',d);
  gaps.push(amber?'amber':r.stopReason);
 }
 if(gaps.length!==1)fail('not an isolated interruption');
 if(s.kind==='compare-missed-rep'){
  if(!COMPARE_T3||gaps[0]!=='missed'||rows.some(x=>x.rir<b.effort.min+1))fail('compare lane not an eligible missed-session rep');
  // Check the second prior normal record independently from compareMissedRep.
  const priorEvents=[];
  for(let d=addDays(R.date,-1);daysBetween(d,date)<=14;d=addDays(d,-1)){
   const prev=recordOn(l,d),plan=scheduledOn(l,d,id);
   if(prev&&(prev.readiness==='R'||prev.readiness==='ill'||prev.dose.actualDose==='hold'||prev.dose.returningAfterBreak||['pain','illness','other'].includes(prev.stopReason))){fail('rep trial has earlier red/symptom barrier',d);break;}
   if(!plan&&!prev?.dose.blocks.some(x=>x.id===id))continue;
   priorEvents.push({prev,plan,d});break;
  }
  if(priorEvents.length!==1)fail('rep trial has no second record in window');
  else{
   const {prev,plan,d}=priorEvents[0],pb=prev?.dose.blocks.find(x=>x.id===id),pr=prev?rowsOf(prev,id):[];
   if(!plan||!prev||!pb||prev.status!=='completed'||prev.readiness!=='G'||prev.dose.actualDose!=='normal'||!same(prev.plan,day.plan)||plan.session.phase!==day.session.phase||prev.dose.phase!==day.session.phase||!same(exactDose(pb),exactDose(b))||!same(exactDose(plan.block),exactDose(b))||b.loadingIntent&&prev.dose.kind!==day.session.kind||!cleanSets(prev,pb,id)||pr.some(x=>x.weight!==s.kg||x.rir<b.effort.min+1))fail('rep trial has no second matching clean same-load reserve record',d);
  }
 }
 if(gaps.length===1)T.interruptionKinds[gaps[0]]=(T.interruptionKinds[gaps[0]]||0)+1;
}
// Calibration is a different policy from interrupted/boundary repeats.
// Independent check: last relevant exposure, same role, same active plan
// and phase, all recorded sets meet both old and new requirements; only
// a workload proven no harder than the prior one receives a number.
function checkCalibration(l,day,date,b,a,who){
 const s=a.suggestion,id=b.id,R=recordOn(l,a.benchmarkDate),p=R&&scheduledOn(l,R.date,id),rb=R?.dose.blocks.find(x=>x.id===id),A=R?rowsOf(R,id):[];
 const fail=(what,on)=>bad('calibration: '+what,{who,date,id,on});
 if(!R||!p||!rb||R.status!=='completed'||R.readiness!=='G'||R.dose.actualDose!=='normal'||!same(R.plan,day.plan)||p.session.phase!==day.session.phase||R.dose.phase!==day.session.phase||daysBetween(R.date,date)>14||!same(exactDose(rb),exactDose(p.block))||!cleanSets(R,rb,id)){fail('no clean latest effective origin');return;}
 if(!same([rb.id,rb.variant??null,rb.kind,rb.unloaded??false,rb.unilateral??false,rb.loadingIntent??null,rb.progression,rb.coarseBridge??false,rb.fixedDumbbellBridge??false],[id,b.variant??null,b.kind,b.unloaded??false,b.unilateral??false,b.loadingIntent??null,b.progression,b.coarseBridge??false,b.fixedDumbbellBridge??false])||b.loadingIntent&&R.dose.kind!==day.session.kind||b.sets>rb.sets||b.restSeconds<rb.restSeconds||b.reps[0]>rb.reps[0]||b.reps[1]>rb.reps[1]||b.effort.min<rb.effort.min||b.effort.max<rb.effort.max||rb.effort.method!=='rir')fail('not same exact exercise or no-harder prescription');
 if(s.kg!==A[0]?.weight||s.targetReps!==Math.min(...A.map(x=>x.reps))||A.some(x=>x.reps<b.reps[0]||x.reps>b.reps[1]||x.rir<b.effort.min))fail('numeric calibration not already achieved');
 for(let d=addDays(R.date,1);d<date;d=addDays(d,1)){const r=recordOn(l,d);if(scheduledOn(l,d,id)||r?.dose.blocks.some(x=>x.id===id))fail('newer relevant session',d);if(r&&(r.readiness==='R'||r.readiness==='ill'||r.dose.actualDose==='hold'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason)))fail('newer symptom/red barrier',d);}
}
// ---- the independent check of one piece of advice ----
function check(ledger,day,date,planned,readiness,advice,who){
 const s=advice.suggestion,id=planned.id;T.checksMade++;
 if(readiness!=='G')bad('advice on an amber or red day',{who,date,id,kind:s.kind});
 if(day.session.phase==='recovery')bad('advice in a recovery week',{who,date,id,kind:s.kind});
 if(['compare-different-gap','compare-clean-recovery-other'].includes(s.kind)){checkExtra(ledger,day,date,planned,advice,who);return;}
 if(s.kind==='repeat-calibration'){checkCalibration(ledger,day,date,planned,advice,who);return;}
 if(['repeat-interruption','compare-missed-rep'].includes(s.kind)){checkInterrupted(ledger,day,date,planned,advice,who);return;}
 if(['repeat-boundary','boundary-rep'].includes(s.kind)){checkRepeat(ledger,day,date,planned,advice,who);return;}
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
 const rnd=rng(seed+Number(process.env.SEED_SET||0)*104729),pick=a=>a[Math.floor(rnd()*a.length)];
 const persona0={skip:pick([0,0.08,0.2]),amber:pick([0.05,0.15,0.3]),red:pick([0,0.05,0.1]),stop:pick([0,0.04,0.1]),obey:pick([0.5,0.8,1]),sloppy:pick([0,0.08,0.2]),strong:pick([0,1,2,3]),changePlan:rnd()<0.3?10+Math.floor(rnd()*45):-1,fixed:rnd()<0.25};
 // --ordinary. An ordinary athlete: misses one session in ten, has one amber day in ten and a red day one time in
 // fifty, stops one session in a hundred, does what the app says nine times in ten and otherwise repeats last time,
 // logs every set at one weight, never fails a set, and always leaves at least the reserve asked for. No plan change.
 // The hostile athlete's draws are still taken first, so the default run is unchanged by this option existing.
 const persona=ORDINARY?{skip:0.1,amber:0.1,red:0.02,stop:0.01,obey:0.9,sloppy:0,strong:2,changePlan:-1,fixed:false,steady:true}:persona0;
 let ledger=L.appendAdaptivePlan(L.emptyAdaptiveLedger(),raw,{today:raw.start,confirmed:true}),version=1;const last={},first={};T.runs++;
 for(let n=0;n<84;n++){
  const date=addDays(raw.start,n);
  if(n===persona.changePlan){try{const start=addDays(raw.start,(Math.floor(n/7)+1)*7);ledger=L.appendAdaptivePlan(ledger,{...raw,version:version+1,start,minutes:rnd()<0.5?raw.minutes:raw.minutes===90?60:raw.minutes===60?90:60},{today:date,confirmed:true});version++;T.planChanges++;}catch{}}
  const day=L.adaptiveDay(ledger,date);if(!day.session)continue;
  T.sessionsPlanned++;
  if(rnd()<persona.skip){T.missed++;continue;}
  const r0=rnd(),readiness=r0<persona.red?'R':r0<persona.red+persona.amber?'Y':'G';if(readiness!=='G')T.amberOrRed++;
  let l;try{l=L.beginAdaptiveSession(ledger,date,{today:date,readiness,cleared:true});}catch{continue;}
  const rec=l.sessions[day.session.id],stopAt=rnd()<persona.stop?Math.floor(rnd()*rec.dose.blocks.length):-1;let stopped=false;
  for(const [bi,b] of rec.dose.blocks.entries()){
   if(bi===stopAt){l=L.stopAdaptiveSession(l,rec.id,pick(['pain','illness','fatigue','time','other']));stopped=true;T.stopped++;break;}
   if(b.intervals){for(let i=0;i<b.intervals.count;i++)l=L.logAdaptiveInterval(l,rec.id,{exerciseId:b.id,index:i,workSeconds:b.intervals.workSeconds,recoverySeconds:i===b.intervals.count-1?0:b.intervals.restSeconds,completed:true});continue;}
   if(!b.sets){l=L.logAdaptiveBlock(l,rec.id,{exerciseId:b.id,seconds:Math.max(60,(b.minutes||1)*60),completed:true});continue;}
   if(!b.reps){for(let i=0;i<b.sets;i++)l=L.logAdaptiveSet(l,rec.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:0,seconds:b.holdSeconds||null,distanceM:b.distanceM||null,completed:true});continue;}
   const planned=day.session.blocks.find(x=>x.id===b.id),loaded=!b.unloaded&&['strength','accessory'].includes(b.kind);
   let advice=null;
   if(planned){T.liftExposures++;
    advice=OLD?{suggestion:L.adaptiveProgression(l,b.id,date,b,{readiness,increment:persona.fixed?null:(last[b.id]?.w>=40?2.5:2)}),context:null}:L.adaptiveProgressionAdvice(l,b.id,date,b,{readiness,increment:persona.fixed?null:(last[b.id]?.w>=40?2.5:2),fixedLoad:persona.fixed});
    const numeric=L.adaptiveProgression(l,b.id,date,b,{readiness,increment:persona.fixed?null:(last[b.id]?.w>=40?2.5:2),fixedLoad:persona.fixed});
    if(!OLD&&!same(numeric,advice.suggestion))bad('the two advice functions disagree',{who,date,id:b.id});
    const elig=readiness==='G'&&day.session.phase!=='recovery'&&planned.progression==='double-progression'&&loaded&&same(dose(b),dose(planned));
    if(elig){T.eligibleLiftSessions++;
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
   const s=advice?.suggestion,follow=s&&rnd()<persona.obey,prev=last[b.id];
   let w=loaded?(prev?.w??(b.id==='back-squat'?60:b.id==='bench'?50:b.id==='trap-deadlift'?80:20)):0,reps=prev?.reps??b.reps[0];
   if(follow){if(s.kg!=null)w=s.kg;if(s.targetReps)reps=s.targetReps;else if(UP.includes(s.kind))reps=b.reps[0];}
   else if(loaded&&!persona.steady&&rnd()<0.3)w=Math.max(2,Math.round(w*pick([0.9,1,1,1.05,1.2])*2)/2);
   if(!follow&&!persona.steady)reps=Math.max(1,reps+pick([-2,-1,0,0,1,1,2]));
   if(persona.steady)reps=Math.max(b.reps[0],Math.min(b.reps[1],reps));
   for(let i=0;i<b.sets;i++){
    const messy=rnd()<persona.sloppy,fail=rnd()<persona.sloppy/2;
    l=L.logAdaptiveSet(l,rec.id,{exerciseId:b.id,index:i,kg:b.unloaded?null:(loaded?(messy?w+2:w):0),reps:Math.max(1,fail?Math.max(1,b.reps[0]-2):reps),rir:b.effort?.method==='rir'?Math.max(0,Math.min(10,fail?0:b.effort.min+persona.strong-Math.floor(rnd()*3))):null,completed:true});
   }
   if(loaded&&planned&&!(b.id in first))first[b.id]=w;
   last[b.id]={w,reps};
  }
  if(!stopped){try{l=L.completeAdaptiveSession(l,rec.id);}catch{}}
  ledger=l;
 }
 const O=T.outcome;
 for(const id of Object.keys(first)){const d=last[id].w-first[id];O.lifts++;O.kg+=d;O.pctSum+=d/first[id];if(d>0)O.heavier++;if(d<0)O.lighter++;
  if(['back-squat','trap-deadlift','goblet','db-rdl','rear-foot-split'].includes(id)){O.mainLeg++;O.mainLegKg+=d;O.mainLegPctSum+=d/first[id];if(d>0)O.mainLegHeavier++;if(d<0)O.mainLegLighter++;}}
}
let n=0;
for(const [kit,equipment] of Object.entries(kits))for(const [combat,combatMinutes] of combats)for(const days of layouts)for(const priority of ['balanced','strength','power','engine'])for(const experience of ['some','experienced'])for(const minutes of [45,60,90])for(const seed of [1,2,3]){
 n++;run({id:'hostile-'+n,version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority,experience,equipment,combat,combatMinutes},n*7919+seed,[kit,Object.keys(combat).length+' combat days',days.join('+'),priority,experience,minutes,'seed '+seed].join(' / '));
}
for(const [kit,equipment] of Object.entries(kits))for(const days of [['mon','thu'],['mon','wed','sat']])for(const minutes of [30,45,60])for(const seed of [1,2,3,4]){
 n++;run({id:'hostile-'+n,version:1,start:'2026-12-28',age:30,physiqueFocus:[],days,minutes,priority:'balanced',experience:'new',equipment,combat:{},combatMinutes:{}},n*7919+seed,[kit,'new to training',days.join('+'),minutes,'seed '+seed].join(' / '));
}
const git=(...a)=>{try{return execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();}catch{return null;}};
const pct=(a,b)=>b?Math.round(1000*a/b)/10:null,O=T.outcome,K=T.eligibleKinds;
// The figures to compare between two trees. "Plain repeat possible" is this script's own reading of silent sessions where
// the last clean record of the same prescription could simply have been repeated (see the comment where it is counted).
const summary={athlete:ORDINARY?'ordinary (--ordinary)':'hostile (default)',eligibleLiftSessions:T.eligibleLiftSessions,withANumberPct:pct(T.eligibleWithANumber,T.eligibleLiftSessions),
 loadIncreasesAskedFor:(K.increase||0)+(K['trial-increase']||0),liftsEndingHeavierPct:pct(O.heavier,O.lifts),liftsEndingLighter:O.lighter,totalKgGained:Math.round(O.kg),
 mainLegLiftsEndingHeavierPct:pct(O.mainLegHeavier,O.mainLeg),mainLegKgGained:Math.round(O.mainLegKg),
 silentButAPlainRepeatWasPossiblePct:pct(T.plainRepeatPossible,T.eligibleLiftSessions),withANumberIfThoseWereOfferedPct:pct(T.eligibleWithANumber+T.plainRepeatPossible,T.eligibleLiftSessions)};
const result={note:'Claude Cycle 7 '+(ORDINARY?'ordinary-athlete measure':'hostile-athlete check')+' of the load and rep advice. Invented athletes. No programme is changed by this script.',source:git('rev-parse','HEAD'),seedSet:Number(process.env.SEED_SET||0),compareOnlyT3:COMPARE_T3,compareOnlyExtra:COMPARE_EXTRA,
 safetyRulesApplied:OLD?'no: this tree is from before Cycle 7 and has no adaptiveProgressionAdvice, so it is measured only':'yes',totalViolations:Object.values(T.violations).reduce((a,b)=>a+b,0),summary,...T};
if(OUT_FILE)writeFileSync(OUT_FILE,JSON.stringify(result,null,1));
console.log(JSON.stringify({...result,examples:result.examples.slice(0,4),silentExamples:result.silentExamples.slice(0,4),missedRepeatExamples:result.missedRepeatExamples.slice(0,4)},null,1));

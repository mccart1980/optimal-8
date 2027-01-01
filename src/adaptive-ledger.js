// Development-only ledger. Keep original prescriptions and completed dose
// snapshots; never regenerate a past session from today's preferences.
import {adaptiveActiveFrom,adaptivePlanForDate,adaptivePlanIdentity} from './adaptive-plan-identity.js';
import {createAdaptivePrescription,doseForReadiness,suggestProgress} from './adaptive-prescription.js';
import {learningOn,oldLoad} from './adaptive-learning.js';
import {loadStepKey} from './adaptive-load-steps.js';
import {ADAPTIVE_CATALOG} from './adaptive-catalog.js';
const clone=x=>JSON.parse(JSON.stringify(x));
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T12:00:00Z'))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x;
export {emptyAdaptiveLedger} from './adaptive-plan-identity.js';
const requireDate=d=>{if(!iso(d))throw Error('Valid local calendar date required.');};
const allSessions=p=>p.weeks.flatMap(w=>w.sessions);
function selectedPlan(ledger,date){requireDate(date);return adaptivePlanForDate(ledger,date);}
export function adaptiveDay(ledger,date){
 const p=selectedPlan(ledger,date);
 if(!p)return {type:'unplanned',session:null,plan:null};
 if(p.coachEndedFrom&&date>=p.coachEndedFrom)return {type:'coach-ended',session:null,plan:adaptivePlanIdentity(p)};
 const session=allSessions(p).find(s=>s.date===date)||null;
 const end=new Date(p.effective+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+83);const last=end.toISOString().slice(0,10);
 return {type:session?'gym':date>last?'programme-ended':'non-gym',session:session?clone(session):null,plan:adaptivePlanIdentity(p)};
}
export function appendAdaptivePlan(ledger,input,{today,confirmed=false}={}){
 requireDate(today);if(!confirmed)throw Error('Confirm the new dated plan.');
 if(input.start<today)throw Error('A new plan cannot rewrite past dates.');
 const last=ledger.plans.at(-1);
 if(last&&(input.id!==last.id||input.version!==last.version+1||input.start<=adaptiveActiveFrom(last)))throw Error('Use the next version and a later effective date.');
 if(!last&&input.version!==1)throw Error('The first plan must be version one.');
 // Cannot replace even a partial workout already started on a future date;
 // choose a later effective week rather than orphaning its records.
 if(Object.values(ledger.sessions).some(s=>s.date>=input.start))throw Error('A session on or after that date already has a record.');
 const plan=createAdaptivePrescription(input);
 return {...ledger,plans:[...ledger.plans,clone(plan)]};
}
export function beginAdaptiveSession(ledger,date,{today,readiness,medicalHold=false,cleared=false,returningAfterBreak=false}={}){
 requireDate(today);if(today!==date)throw Error('Start only the workout scheduled for today.');
 const day=adaptiveDay(ledger,date);
 if(!day.session)throw Error('No gym session planned for this date.');
 const id=day.session.id;
 // Fail closed: the existing health/clearance flow must authorise activity.
 if(!cleared||medicalHold||readiness==='ill')throw Error('Training is not cleared.');
 if(returningAfterBreak&&readiness==='G')readiness='Y';
 const existing=ledger.sessions[id];
 if(existing){if(existing.status!=='started')throw Error('This workout is already closed.');
  const severity={G:0,Y:1,R:2};if(!(readiness in severity)||severity[readiness]>severity[existing.readiness]||(returningAfterBreak&&!existing.dose.returningAfterBreak&&existing.readiness!=='R'))throw Error('Readiness worsened. Stop this workout and retain the partial record.');
  return ledger; // Retain the original lower dose instead of ramping back up.
 }
 const dose=doseForReadiness(day.session,readiness,{medicalHold,returningAfterBreak,equipment:selectedPlan(ledger,date)?.equipment||[]});
 return {...ledger,sessions:{...ledger.sessions,[id]:{id,date,plan:day.plan,readiness,dose:clone(dose),sets:{},blocks:{},status:'started'}}};
}
export {logAdaptiveSet,undoAdaptiveSet,logAdaptiveBlock,logAdaptiveInterval,stopAdaptiveSession,completeAdaptiveSession} from './adaptive-records.js';
// Keep a numeric benchmark distinct from context-only coaching advice.
// A more recent incompatible/failed/reduced dose must never be used to
// increase a different prescription; the athlete keeps their actual history.
// Round 6. A repeat after ONE missed session of a lift (the older rule's number, and the plain repeat guide): the most
// scheduled normal-week sessions of any kind that may have been missed between the last clean session and today, the
// missed one included.
export const REPEAT_MISSED_VISITS_CAP=2;
// OWNER'S DECISION B (1 January 2027). After ONE amber day on the lift, done in full, one other scheduled session left
// unlogged in between counts as rest, so the unchanged weight is still handed back. Nothing else may have gone wrong:
// no second missed session, no other session eased, cut short, left open or not done in full, no record that is not
// its day's scheduled session. This is for the amber day only; a session cut short keeps the stricter rule.
export const AMBER_RETURN_MISSED_VISITS=1;
function progressionEvidence(ledger,exerciseId,targetDate,targetBlock,{readiness='G',increment=null,fixedLoad=false}={}){
 requireDate(targetDate);
 if(targetBlock?.id===exerciseId&&learningOn(ledger,exerciseId,targetDate))return {suggestion:null,reason:'learning'};   // being learnt: no weight at all, old or new
 if(readiness!=='G'||targetBlock?.id!==exerciseId)return {suggestion:null,reason:null};
 // Once it's passed, or learning was given up, nothing lifted before that day counts.
 const before=oldLoad(ledger,exerciseId);
 const day=adaptiveDay(ledger,targetDate),selected=day.session,target=selected?.blocks.find(b=>b.id===exerciseId);
 if(!target||selected.phase==='recovery'||!['double-progression','quality-only'].includes(targetBlock.progression)||targetBlock.progression==='quality-only'&&!targetBlock.unloaded)return {suggestion:null,reason:null};
 const signature=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null,b.progression,b.coarseBridge??false,b.fixedDumbbellBridge??false]);
 if(signature(target)!==signature(targetBlock))return {suggestion:null,reason:null};
 // Do not leave a numeric starting recommendation visible after actual
 // current-set evidence contradicts it. Earlier sets in other lifts do
 // not replace this lift's benchmark; a stopped workout is closed.
 const current=ledger.sessions[selected.id];
 if(current&&(current.status==='stopped'||current.readiness!=='G'||current.dose.actualDose!=='normal'))return {suggestion:null,reason:null};
 if(current&&Object.values(current.sets||{}).some(x=>x.exerciseId===exerciseId&&(!x.completed||target.reps&&x.reps<target.reps[0]||target.effort?.method==='rir'&&(!Number.isFinite(x.rir)||x.rir<target.effort.min))))return {suggestion:null,reason:'current-set-below-target'};
 const identity=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.unilateral??false,b.unloaded??false]);
 const same=b=>b&&identity(b)===identity(target);
 const plan=selectedPlan(ledger,targetDate);
 const samePlan=r=>r?.plan?.id===day.plan?.id&&r.plan.version===day.plan.version&&r.plan.effective===day.plan.effective&&JSON.stringify(r.plan.coachSource??null)===JSON.stringify(day.plan.coachSource??null);
 const records=Object.values(ledger.sessions).filter(r=>r.date<targetDate);
 const prior=records.filter(r=>r.dose.blocks.some(b=>b.id===exerciseId));
 if(!prior.length)return {suggestion:null,reason:'first-record'};
 const dates=new Map(prior.map(r=>[r.date,r]));
 // Include unrecorded scheduled exposures and reduced workouts that omitted
 // the lift. A missing log isn't proof that the athlete trained or rested.
 for(const planned of allSessions(plan))if(planned.date<targetDate&&planned.blocks.some(b=>b.id===exerciseId)&&!dates.has(planned.date))dates.set(planned.date,ledger.sessions[planned.id]??null);
 const recent=[...dates.entries()].sort((a,b)=>b[0].localeCompare(a[0])).filter(([d])=>!before(d));
 if(!recent.length)return {suggestion:null,reason:'first-record'};
 const normal=r=>r&&samePlan(r)&&r.status==='completed'&&r.dose.actualDose==='normal'&&r.readiness==='G'&&r.dose.phase!=='recovery';
 const rows=r=>Object.values(r.sets).filter(s=>s.exerciseId===exerciseId).sort((a,b)=>a.index-b.index);
 const comparable=(r,b)=>normal(r)&&r.dose.phase===selected.phase&&signature(b)===signature(target)&&(!target.loadingIntent||r.dose.kind===selected.kind);
 const success=(r,b)=>{const actual=rows(r);return normal(r)&&same(b)&&Array.isArray(b.reps)&&b.sets>0&&actual.length===b.sets&&actual.every(s=>s.completed&&Number.isInteger(s.reps)&&s.reps>=b.reps[0]&&Number.isFinite(s.weight)&&s.weight>0&&s.weight===actual[0].weight&&Number.isFinite(s.rir)&&s.rir>=(b.effort?.min??Infinity));};
 const matched=[];let reason='different-dose';
 for(const [date,r] of recent){
  // This is a conservative recency gate for numeric recommendations, not a
  // diagnosis of detraining or a change to the app's declared-return rules.
  // A missed scheduled exposure is independently a barrier even within 14 days.
  if((Date.parse(targetDate+'T12:00:00Z')-Date.parse(date+'T12:00:00Z'))/86400000>14){reason='older-history';break;}
  if(!r){reason='missing-log';break;}
  if(!samePlan(r)){reason='different-plan';break;}
  if(r.practice&&Object.hasOwn(r.practice,exerciseId)){reason='first-record';break;}   // that day was practice, not sets: there's no load before it to go by
  const b=r.dose.blocks.find(b=>b.id===exerciseId);
  if(!normal(r)){reason=r.stopReason==='pain'||r.stopReason==='illness'?'stopped-symptoms':'reduced-or-incomplete';break;}
  if(!same(b)){reason='different-variant';break;}
  if(comparable(r,b)){matched.push(r);if(matched.length===2)break;continue;}
  if(r.dose.phase!==selected.phase){reason='phase-change';break;}
  // Allow a successful differently prescribed same lift to sit between
  // matching doses, including when the session label is the same. Do not
  // transfer the other dose's load or skip failed/unknown-effort work.
  if(!success(r,b)||target.loadingIntent&&!b.loadingIntent){reason='unsuccessful-different-dose';break;}
 }
 const [last,earlier]=matched;
 // The measured stale-visit case concerns dumbbells with adjustable loads.
 // A newer clean exposure of this exact lift may establish a compatible
 // smaller visit. It can only repeat actually achieved work, not extrapolate
 // reps or transfer a load between movements, variants, roles or phases.
 // Use the most recent scheduled exposure, never skip a missing or failed day.
 const compatibleVisit=()=>{
   if(fixedLoad||loadStepKey(exerciseId)!=='dumbbells'||target.unloaded||target.progression!=='double-progression'||target.effort?.method!=='rir'||!Array.isArray(target.reps))return null;
   const [date,r]=recent[0]||[],p=allSessions(plan).find(s=>s.date===date),pb=p?.blocks.find(b=>b.id===exerciseId),b=r?.dose.blocks.find(b=>b.id===exerciseId);
   if(!date||((Date.parse(targetDate+'T12:00:00Z')-Date.parse(date+'T12:00:00Z'))/86400000)>14||!normal(r)||!p||r.id!==p.id||p.phase!==selected.phase||r.dose.phase!==selected.phase||!pb||!b||p.kind!==r.dose.kind||signature(pb)!==signature(b)||!same(b)||signature(b)===signature(target)||!success(r,b))return null;
   if(target.loadingIntent!==b.loadingIntent||target.loadingIntent&&r.dose.kind!==selected.kind||target.progression!==b.progression||(target.coarseBridge??false)!==(b.coarseBridge??false)||(target.fixedDumbbellBridge??false)!==(b.fixedDumbbellBridge??false)||b.effort?.method!=='rir'||target.sets>=b.sets||target.restSeconds<b.restSeconds||target.effort.min<b.effort.min||target.effort.max<b.effort.max)return null;
   if(records.some(x=>x.date>date&&(x.readiness==='R'||x.readiness==='ill'||x.dose.actualDose==='hold'||x.dose.returningAfterBreak||['pain','illness','other'].includes(x.stopReason))))return null;
   const actual=rows(r),reps=Math.min(target.reps[1],...actual.map(x=>x.reps));
   if(reps<target.reps[0]||actual.some((x,i)=>x.index!==i||x.rir<target.effort.min))return null;
   return {suggestion:{kind:'repeat-visit-size',kg:actual[0].weight,targetReps:reps},reason:null,benchmarkDate:r.date};
 };
 if(!last){
  // Cycle 8: a single isolated interruption may permit a *repeat*, never
  // progression. The actual calendar must establish both the interruption
  // and the last matching normal record. No inferred rest or cross-dose kg.
  if(!target.unloaded&&target.progression==='double-progression'&&target.effort?.method==='rir'&&Array.isArray(target.reps)&&['missing-log','reduced-or-incomplete'].includes(reason)){
   const scheduled=new Map(allSessions(plan).map(s=>[s.date,s]));
   const priorByDate=new Map(records.map(r=>[r.date,r]));
   const roleMatches=s=>!target.loadingIntent||s.kind===selected.kind;
   const symptomBarrier=r=>r&&(r.readiness==='R'||r.readiness==='ill'||r.dose.actualDose==='hold'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason));
   let interruption=null,otherRecordedRows=[],finishedBeforeStop=null;const newerOtherPrescription=[];
   // Round 6. EVERY day back to the benchmark is read, with or without this lift, the same as the newer amber-day
   // return: scheduled sessions of any kind left unlogged, other sessions eased, cut short or left open, logged
   // sessions not done in full (the benchmark's too), and records that are not the scheduled session of this plan and
   // version. What each kind of interruption allows is decided where the number is given, below.
   let dayMissed=0,dayNotNormal=0,dayShort=0,dayMismatch=false;
   for(let offset=1;offset<=14;offset++){
    const d=new Date(targetDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-offset);const date=d.toISOString().slice(0,10);if(before(date))break;
    const p=scheduled.get(date),r=priorByDate.get(date),pb=p?.blocks.find(b=>b.id===exerciseId),rb=r?.dose.blocks.find(b=>b.id===exerciseId);
    if(p&&!r)dayMissed++;
    if(r){if(!samePlan(r)||!p||r.id!==p.id||!savedDoseIsThePrescribedOne(ledger,r))dayMismatch=true;if(!(r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'))dayNotNormal++;else if(!sessionMetInFull(r))dayShort++;}
    // A recorded red/symptom stop is relevant even if reduced work omitted
    // this lift. Do not treat another plan's calendar as this one.
    if(symptomBarrier(r))break;
    if(!pb&&!rb)continue;
    if(!pb||p.phase!==selected.phase||!same(pb)||!roleMatches(p))break;
    if(r&&(!samePlan(r)||r.id!==p.id||r.dose.phase!==p.phase||r.dose.kind!==p.kind))break;
    if(normal(r)){
     if(!rb||signature(pb)!==signature(rb)||!success(r,rb))break;
     if(signature(rb)!==signature(target)){newerOtherPrescription.push(rows(r));continue;}
     const actual=rows(r),reps=Math.min(target.reps[1],...actual.map(x=>x.reps));
     // Claude, proposed guard. Since this benchmark the athlete has done the same lift clean under another prescription
     // and is already ahead of the repeat for today's prescription: a heavier weight for at least today's lowest reps,
     // or the same weight for more reps (counted up to today's top of range). Sending them back would be a step back,
     // so no number is given. No weight is taken from that other prescription.
     const ahead=o=>{const kg=o[0].weight,done=Math.min(...o.map(x=>x.reps));return (kg>actual[0].weight&&done>=target.reps[0])||(kg===actual[0].weight&&Math.min(target.reps[1],done)>reps);};
     if(interruption&&newerOtherPrescription.some(ahead))return {suggestion:null,reason:'newer-clean-other-dose'};
     // Claude, proposed second guard, same principle. The session that was cut short for time or tiredness had already
     // finished every set of this lift, clean, at today's prescription, and those sets are ahead of the older benchmark.
     // Sending the athlete back to the older number would be a step back, so no number is given.
     if(interruption&&finishedBeforeStop&&ahead(finishedBeforeStop))return {suggestion:null,reason:'finished-before-stop'};
     // after an amber day or a session cut short: only if nothing else went wrong on any day in between (the
     // interruption itself is the one day that is not normal)
     // (owner's decision B) after an amber day, one other missed session in between is rest; after a session cut short, none
     if(interruption&&interruption!=='missed'&&!(dayMissed<=(interruption==='amber'?AMBER_RETURN_MISSED_VISITS:0)&&dayNotNormal===1&&dayShort===0&&!dayMismatch))break;
     // after one missed session of this lift: a missed session can be rest, so one more missed visit is allowed (the
     // cap). Not when more were missed than that, and not when another session was eased, cut short, left open or
     // not done in full, or a record is not the scheduled session of its day. (In those cases the plain repeat guide,
     // with its return wording, still answers; the weight it names is the same and never more.)
     if(interruption==='missed'&&(dayMissed>REPEAT_MISSED_VISITS_CAP||dayNotNormal>0||dayShort>0||dayMismatch))break;
     if(interruption&&actual.every((x,i)=>x.index===i)&&otherRecordedRows.every(x=>x.weight>=actual[0].weight||interruption==='amber')){
      return {suggestion:{kind:'repeat-interruption',kg:actual[0].weight,targetReps:reps},reason:null,benchmarkDate:r.date};
     }
     break;
    }
    // The interruption must be one scheduled instance of this exact dose.
    if(interruption||signature(pb)!==signature(target))break;
    if(!r){interruption='missed';continue;}
    // Round 5: the amber day counts as the one interruption only if the WHOLE eased session was done as prescribed, the
    // same standard as the newer amber-day return (sessionMetInFull). Otherwise it is eased work and nothing is said.
    const amber=r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced'&&sessionMetInFull(r);
    const stopped=r.status==='stopped'&&['G','Y'].includes(r.readiness)&&['normal','reduced'].includes(r.dose.actualDose)&&['time','fatigue'].includes(r.stopReason);
    if(!amber&&!stopped)break;
    const actual=rows(r);
    if(!rb||!same(rb)||!Array.isArray(rb.reps)||rb.effort?.method!=='rir'||actual.some((x,i)=>x.index!==i||!x.completed||!Number.isFinite(x.weight)||x.weight<=0||!Number.isInteger(x.reps)||x.reps<rb.reps[0]||!Number.isFinite(x.rir)||x.rir<rb.effort.min||x.weight!==actual[0].weight)||amber&&actual.length!==rb.sets)break;
    interruption=amber?'amber':r.stopReason;otherRecordedRows=actual;
    if(stopped&&r.dose.actualDose==='normal'&&signature(rb)===signature(target)&&actual.length===rb.sets)finishedBeforeStop=actual;
   }
  }

  // A new programme/phase or a planned recovery week is not permission to
  // progress. An exact, recent, successful normal record can support only
  // a repeat. Walk the actual effective calendar, including the old plan,
  // so neither an abandoned future schedule nor an unlogged old session
  // can silently become a clean bridge.
  if(!target.unloaded&&target.progression==='double-progression'&&['different-plan','phase-change','different-dose','reduced-or-incomplete','unsuccessful-different-dose'].includes(reason)){
   const sameLineage=p=>p?.id===day.plan.id&&JSON.stringify(p.coachSource??null)===JSON.stringify(day.plan.coachSource??null);
   const priorByDate=new Map(records.map(r=>[r.date,r]));
   const complete=(r,b)=>{const actual=rows(r);return r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&b&&Array.isArray(b.reps)&&b.effort?.method==='rir'&&actual.length===b.sets&&actual.every((x,i)=>x.index===i&&x.completed&&Number.isInteger(x.reps)&&x.reps>=b.reps[0]&&Number.isFinite(x.weight)&&x.weight>0&&x.weight===actual[0].weight&&Number.isFinite(x.rir)&&x.rir>=b.effort.min);};
   let plannedRecovery=false,extraRepBlocked=false;
   for(let offset=1;offset<=14;offset++){
    const d=new Date(targetDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-offset);const date=d.toISOString().slice(0,10);if(before(date))break;
    const past=adaptiveDay(ledger,date),r=priorByDate.get(date),pb=past.session?.blocks.find(b=>b.id===exerciseId),rb=r?.dose.blocks.find(b=>b.id===exerciseId);
    // T4: any recorded red/hold/symptom/return barrier on ANY date
    // prevents the optional extra rep. An unrelated unlogged visit is
    // not assumed to be either a completed session or a symptom.
    if(r&&(r.readiness==='R'||r.readiness==='ill'||r.dose.actualDose==='hold'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason)))extraRepBlocked=true;
    if(!pb&&!rb)continue;
    if(!pb||!rb||!sameLineage(past.plan)||!r||JSON.stringify(r.plan)!==JSON.stringify(past.plan)||r.dose.phase!==past.session.phase||r.dose.kind!==past.session.kind||signature(pb)!==signature(rb)||!same(rb)||!complete(r,rb))break;
    if(past.session.phase==='recovery'){
      plannedRecovery=true;
      // Exact recovery exposures within this active plan, never a
      // different version or an incompatible recorded calendar.
      if(!samePlan(r)||r.id!==past.session.id)extraRepBlocked=true;
      continue;
    }
    const actual=rows(r),changed=plannedRecovery||!samePlan(r)||r.dose.phase!==selected.phase||r.dose.kind!==selected.kind;
    // Preserve the existing conservative repeat across compatible plan/
    // phase changes. Only a completed planned recovery exposure, within
    // the same plan and with spare reserve in every prior set, permits
    // one optional extra rep at exactly the same load.
    if(changed&&signature(rb)===signature(target)&&actual.every(x=>x.reps===actual[0].reps&&x.reps<=target.reps[1])){
      const canStep=plannedRecovery&&!extraRepBlocked&&samePlan(r)&&r.id===past.session.id&&(!target.loadingIntent||r.dose.kind===selected.kind)&&target.effort?.method==='rir'&&actual[0].reps<target.reps[1]&&actual.every(x=>x.rir>=target.effort.min+1);
      return {suggestion:{kind:canStep?'boundary-rep':'repeat-boundary',kg:actual[0].weight,targetReps:actual[0].reps+(canStep?1:0)},reason:null,benchmarkDate:r.date};
    }
    break;
   }
   if(plannedRecovery&&reason==='reduced-or-incomplete')reason='planned-recovery';
  }
  // A changed prescription can receive an optional same-load calibration
  // only when the most recent actual clean record proves today's entire
  // workload is no harder. Never infer a number from another lift or phase.
  if(reason==='different-dose'&&!target.unloaded&&target.progression==='double-progression'&&target.effort?.method==='rir'&&Array.isArray(target.reps)){
   const [date,r]=recent[0]||[],p=allSessions(plan).find(s=>s.date===date),pb=p?.blocks.find(b=>b.id===exerciseId),b=r?.dose.blocks.find(b=>b.id===exerciseId);
   if(normal(r)&&p&&r.id===p.id&&p.phase===selected.phase&&r.dose.phase===selected.phase&&pb&&b&&p.kind===r.dose.kind&&signature(pb)===signature(b)&&same(b)&&success(r,b)&&(!target.loadingIntent||r.dose.kind===selected.kind)&&target.loadingIntent===b.loadingIntent&&target.progression===b.progression&&(target.coarseBridge??false)===(b.coarseBridge??false)&&(target.fixedDumbbellBridge??false)===(b.fixedDumbbellBridge??false)&&b.effort?.method==='rir'&&target.sets<=b.sets&&target.restSeconds>=b.restSeconds&&target.reps[0]<=b.reps[0]&&target.reps[1]<=b.reps[1]&&target.effort.min>=b.effort.min&&target.effort.max>=b.effort.max&&!records.some(x=>x.date>date&&(x.readiness==='R'||x.readiness==='ill'||x.dose.actualDose==='hold'||x.dose.returningAfterBreak||['pain','illness','other'].includes(x.stopReason)))){
    const actual=rows(r),reps=Math.min(...actual.map(x=>x.reps));
    if(actual.every((x,i)=>x.index===i&&x.reps>=target.reps[0]&&x.reps<=target.reps[1]&&x.rir>=target.effort.min))return {suggestion:{kind:'repeat-calibration',kg:actual[0].weight,targetReps:reps},reason:null,benchmarkDate:r.date};
   }
  }
  // A single isolated missed/easier exposure may sit beside confirmed
  // planned recovery. Both must be visible in the exact same plan. Never
  // escalate, cross a symptom barrier or treat an unlogged recovery as done.
  // Clean different-size work may be present but its load is never borrowed.
  if(!target.unloaded&&target.progression==='double-progression'&&target.effort?.method==='rir'&&Array.isArray(target.reps)){
   const schedule=new Map(allSessions(plan).map(s=>[s.date,s])),byDate=new Map(records.map(r=>[r.date,r]));
   let recovery=false,interruption=null;const newer=[];
   for(let offset=1;offset<=14;offset++){
    const d=new Date(targetDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-offset);const date=d.toISOString().slice(0,10);if(before(date))break;
    const p=schedule.get(date),r=byDate.get(date),pb=p?.blocks.find(b=>b.id===exerciseId),rb=r?.dose.blocks.find(b=>b.id===exerciseId);
    if(r&&(r.readiness==='R'||r.readiness==='ill'||r.dose.actualDose==='hold'||r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason)))break;
    if(!pb&&!rb)continue;
    if(!pb||!same(pb)||pb.loadingIntent!==target.loadingIntent||target.loadingIntent&&p.kind!==selected.kind)break;
    if(!r){if(interruption||p.phase==='recovery'||signature(pb)!==signature(target))break;interruption='missed';continue;}
    if(!rb||!samePlan(r)||r.id!==p.id||r.dose.phase!==p.phase||r.dose.kind!==p.kind||!same(rb)||rb.loadingIntent!==target.loadingIntent||r.status!=='completed'||rb.effort?.method!=='rir'||!Array.isArray(rb.reps))break;
    const actual=rows(r);if(actual.length!==rb.sets||actual.some((x,i)=>x.index!==i||!x.completed||!Number.isFinite(x.weight)||x.weight<=0||x.weight!==actual[0].weight||!Number.isInteger(x.reps)||x.reps<rb.reps[0]||!Number.isFinite(x.rir)||x.rir<rb.effort.min))break;
    if(r.readiness==='Y'&&r.dose.actualDose==='reduced'){
     if(interruption||p.phase==='recovery'||signature(pb)!==signature(target))break;interruption='amber';continue;
    }
    if(r.readiness!=='G'||r.dose.actualDose!=='normal'||signature(pb)!==signature(rb))break;
    if(p.phase==='recovery'){recovery=true;continue;}
    if(signature(rb)!==signature(target)){newer.push(actual);continue;}
    const kg=actual[0].weight,reps=Math.min(target.reps[1],...actual.map(x=>x.reps));
    if(recovery&&interruption&&reps>=target.reps[0]&&!newer.some(q=>q[0].weight>kg&&Math.min(...q.map(x=>x.reps))>=target.reps[0]||q[0].weight===kg&&Math.min(target.reps[1],...q.map(x=>x.reps))>reps))return {suggestion:{kind:'repeat-recovery-interruption',kg,targetReps:reps},reason:null,benchmarkDate:r.date};
    break;
   }
  }
  return {suggestion:null,reason};
 }
 const suggestion=suggestProgress(targetBlock,rows(last),{readiness,increment,fixedLoad,previousHistory:earlier?rows(earlier):null});
 // Prefer a proven newer compatible dose to a stale same-size benchmark
 // only if it prevents stepping back. Do not override a hold/reduction.
 if(suggestion&&['reps','repeat-top','fixed-repeat','fixed-review','confirm-step','review-step'].includes(suggestion.kind)){
   const newer=compatibleVisit();
   if(newer&&newer.benchmarkDate>last.date&&newer.suggestion.kg>suggestion.kg)return newer;
 }
 return {suggestion,reason:suggestion?null:'unconfirmed-sets',benchmarkDate:last.date};
}
// CYCLE 10. A GUIDE IS A REPEAT, A CEILING OR A METHOD. IT IS NEVER PROGRESSION.
// Where the rules above give no number, the athlete was left to find the weight alone. Four plain guides fill part of
// that gap. None of them replaces a rule above, and none can ask for more than the athlete has already done.
//   return-repeat  nothing happened since the last clean, complete session of today's exact prescription except rest:
//                  recovery-week sessions that were missed or done clean, and at most one missed normal-week session.
//                  The rules above each look for one exact pattern and stay silent on the others (a missed session of
//                  the lift's other prescription, a missed recovery week). That session may be repeated: same weight,
//                  no more reps. Never after eased or shortened work.
//   (after eased or shortened work, or two missed normal-week sessions, the app gives no weight. A ceiling a twentieth
//   under was built and measured in Cycle 10 and rejected: it added numbers and cost the athlete their progress.
//   Evidence: docs/evidence/cycle10-claude-after-a-and-b.json.)
//   return-repeat-amber  the same plain repeat when the ONE thing in between is a single amber day of today's own
//                  prescription, in the same plan and version, on which the WHOLE eased session was done as
//                  prescribed: every set of every lift at its reps and its reserve, every hold, carry, timed block
//                  and interval. Nothing else in between, on ANY day: no other session eased, cut short or left
//                  open, no recovery week, no change of plan. Rest days are fine, and ONE other scheduled session
//                  left unlogged counts as rest (owner's decision B, 1 January 2027); a second one does not.
//                  Never if a newer clean session of the lift's other prescription is already ahead
//                  of this repeat. The weight is the last clean weight, never more, and no more reps than were done.
//                  (The broader form, where the amber day was the lift's OTHER prescription, is MEASURE-ONLY:
//                  options.measureAmberReturn==='any'. Only a measuring script sets it. The app never does.)
//   recovery-load  the lift in a planned recovery week. A ceiling a tenth under the last clean, complete session of
//                  this lift, and only when that session's reps already reach the recovery week's range. The recovery
//                  week's own sets and reserve stand. Across amber days on the lift the ceiling is kept and capped at
//                  what was lifted on the amber day, if that is lower (owner's decision A, 1 January 2027): only an
//                  amber day that is the scheduled session of this plan, with the whole eased session done in full.
//                  Not across a session of the lift that was cut short, an eased day that dropped the lift, or an
//                  amber session that was not done in full; and not where a normal-week session of the lift was
//                  missed as well as the amber day. A limit, not a target.
//   limit-after-amber  (owner's decision, 1 January 2027, 13:18) a normal week, a green day, and the only exposures of
//                  this lift since its last clean, complete session of today's exact prescription are amber days: each
//                  one a valid amber record by decision A's standard (the scheduled session of this plan and version,
//                  the WHOLE eased session done as prescribed, this lift in it with every eased set done at one
//                  weight). The athlete is shown that clean session's weight as the MOST to lift today: a limit, not a
//                  target, never more than was lifted in full, and no more reps than were done. It is the plain
//                  repeat's rule with one thing more allowed in between, those amber days, and it is held to the same
//                  standard on every other day: no other session cut short, left open or not done in full, no record
//                  that is not its day's scheduled session, no change of plan, at most ONE other scheduled session
//                  left unlogged (decision B's count), no session of this lift missed, no recovery-week exposure of
//                  the lift in between, and not when a newer clean session of the lift's other prescription is already
//                  ahead. The weight is NOT lowered to the amber day's weight: that cap belongs to the recovery week.
//                  In a normal week a green day goes back to the last full weight; a ceiling set below it was measured
//                  in Cycle 10 and cost the athlete their progress (docs/evidence/cycle10-claude-after-a-and-b.json).
//   limit-after-rest   (owner's go-ahead, 1 January 2027, 14:51) the same limit where ONLY REST lies between the clean
//                  session and today (missed sessions, the plan's lighter week) and the same-weight repeat is withheld
//                  because more was missed than it allows: two or more sessions of the lift, or more than
//                  REPEAT_MISSED_VISITS_CAP scheduled visits. Every other condition of the plain repeat stands.
//   limit-after-stop   (the same go-ahead) the same limit where an exposure since the clean session is a green,
//                  normal-dose session CUT SHORT FOR TIME OR TIREDNESS AFTER THIS LIFT WAS FINISHED IN FULL (others,
//                  if any, valid amber days). Held to the amber limit's standard on every other day, and not given
//                  where the lift in a stopped session was already ahead of the clean session.
//   limit-after-eased-and-rest   (owner's instruction, 1 January 2027, 22:10: the limit's fourth part) the same limit
//                  where BOTH lie between the clean session and today: eased or stopped work on the lift that is valid
//                  by the two standards above (amber days done in full, sessions cut short after the lift was
//                  finished), AND rest (a session of the lift left unlogged, the plan's lighter week, or more other
//                  sessions left unlogged than decision B's one). Each alone already earns the limit; together they
//                  earned nothing. Every other condition stands: nothing else cut short, left open or not done in
//                  full, every record trusted, one plan, not when already ahead, and never across an eased day that
//                  dropped the lift or was not done in full. The recovery week's ceiling is NOT changed: with an
//                  amber day and a missed session of the lift it still gives no number (review of 865e6a8).
//                  None of the four limits is shown when nothing at all has been logged for seven days or more:
//                  the daily check's own "starting back after a break" question comes first.
//   calibrate      the first time a loaded lift is done. No weight at all: today's reps and reserve, and a way to find it.
// Never on an amber, red or held day. Never across pain, illness, a red or held day, or a return after a break. Never
// after an unfinished or failed set of this lift. Never from another lift, variation, plan or phase. Never from a
// record more than 14 days old. In a recovery week the last heavy weight is never handed back unchanged: the ceiling
// is always below it. After eased or unfinished work the app hands the weight back as a target in one case only: the
// single amber day done in full, described above. The three limits name a weight as the most to lift, never a target.
export const GUIDE_RECOVERY_SHARE=0.9,GUIDE_MIN_KG=5;
// The three limits are for an athlete who is training. With nothing at all logged for this many days or more, the
// daily check asks whether they are starting back after a break, and no limit is shown.
export const LIMIT_NOT_AFTER_DAYS_WITH_NOTHING_LOGGED=7;
// Every prescribed block of a recorded session was done as prescribed. A finished session already has every set ticked;
// this also asks, of EVERY block and not only the lift being advised:
//   a lift with reps    every set at its lowest reps or more, with its reserve or more where it has a reserve target,
//                       and with a weight logged where the lift is one that carries a weight (its kit is dumbbells, a
//                       barbell, a trap bar, a cable or a machine); a push-up, pull-up or lunge needs none
//   a hold, a carry     every set at its time or its distance or more
//   a timed block       ticked, and for at least the minutes prescribed (the screen logs the planned minutes, or the
//                       minutes the athlete says they did)
//   intervals           every one done, at its work and its rest or more
// A lift practised instead of trained means its sets were not done. A stopped or still-open session is not done.
const WEIGHT_KIT=['dumbbells','barbell','trapbar','cable','legcurl','kettlebells'];
const CARRIES_A_WEIGHT=new Set(ADAPTIVE_CATALOG.filter(e=>['strength','accessory'].includes(e.kind)&&!e.unloaded&&e.gear.some(k=>WEIGHT_KIT.includes(k))).map(e=>e.id));
// Round 6: THE SAVED DOSE MUST BE THE ONE THE PLAN PRESCRIBES for that day at that readiness: nothing dropped, nothing
// added, nothing changed. It is worked out again from the saved plan and the WHOLE saved dose is compared with it:
// every block, and everything around the blocks as well (the session's id, date, phase, kind, minutes, warm-up and
// the rest). So a record whose dose lost a prescribed block, gained an exercise the plan never held, carries other
// sets, reps, effort or minutes, or claims another phase, kind or day, is not trusted. Only the advisory note (text
// for the athlete) is left out of the comparison. (The storage check refuses a
// changed NORMAL dose on every save and import; an eased dose is only held there to "no more than the plan", so a
// dropped block would pass it. This closes that.)
const canonical=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(q=>[q,v[q]])):v);
export const savedDoseIsThePrescribedOne=(ledger,r)=>{
 try{
  const day=adaptiveDay(ledger,r.date),s=day.session;if(!s||s.id!==r.id||!r.dose)return false;
  const want=doseForReadiness(s,r.readiness,{returningAfterBreak:!!r.dose.returningAfterBreak,equipment:selectedPlan(ledger,r.date)?.equipment||[]});
  // everything but the advisory note: its wording is text for the athlete, not part of what was prescribed
  const bare=d=>{const {note,...rest}=d;void note;return rest;};
  return canonical(bare(want))===canonical(bare(r.dose));
 }catch{return false;}
};
// Round 6: the dose itself must be real. No blocks at all proves nothing, so it is not "done in full"; nor is a block
// with no name, a set count that is not a whole number above zero, or timed work with no minutes to hold it to.
const validBlock=b=>!!b&&typeof b.id==='string'&&b.id.length>0&&(b.sets!==undefined&&b.sets!==null?Number.isInteger(b.sets)&&b.sets>0:b.intervals?Number.isInteger(b.intervals.count)&&b.intervals.count>0:b.minutes>0);
export const sessionMetInFull=r=>!!r&&r.status==='completed'&&!r.stopReason&&!(r.practice&&Object.keys(r.practice).length)&&Array.isArray(r.dose?.blocks)&&r.dose.blocks.length>0&&r.dose.blocks.every(b=>{
 if(!validBlock(b))return false;
 if(b.sets){
  const rows=Object.values(r.sets||{}).filter(x=>x.exerciseId===b.id).sort((x,y)=>x.index-y.index),weighted=!b.unloaded&&Array.isArray(b.reps)&&CARRIES_A_WEIGHT.has(b.id);
  return rows.length===b.sets&&rows.every((x,i)=>x.index===i&&x.completed===true&&(!Array.isArray(b.reps)||Number.isInteger(x.reps)&&x.reps>=b.reps[0])&&(b.effort?.method!=='rir'||Number.isFinite(x.rir)&&x.rir>=b.effort.min)&&(!weighted||Number.isFinite(x.weight)&&x.weight>0)&&(!b.holdSeconds||Number.isFinite(x.seconds)&&x.seconds>=b.holdSeconds)&&(!b.distanceM||Number.isFinite(x.distanceM)&&x.distanceM>=b.distanceM));
 }
 const done=r.blocks?.[b.id];
 if(done?.completed!==true)return false;
 if(b.intervals)return done.metPrescription===true;
 return !(b.minutes>0)||Number.isFinite(done.seconds)&&done.seconds>=Math.round(b.minutes*60);
});
const under=(kg,share)=>Math.floor(kg*share*2+1e-9)/2;   // rounded DOWN to the half kilo
// (1 January 2027) THE NO-NUMBER GUIDE IS NOT LOST IN A RECOVERY WEEK. Before decision A, an amber day on the lift ended
// the search at the nearest clean session with the no-number guide. Since decision A a valid amber day no longer ends
// it, so where that nearest clean session's reps do not reach the recovery range the search goes on to an older one:
// a capped ceiling is given if an older session supports it. Where none does, the answer fell through to nothing (30
// of about 300,000 recovery-week sessions in the evidence for e70a080). loadGuideCore now notes that it passed over
// such a session, and where the search then ends with nothing the no-number guide is given, as it was before.
function loadGuide(ledger,exerciseId,targetDate,targetBlock,options={},reason=null){
 const note={};const guide=loadGuideCore(ledger,exerciseId,targetDate,targetBlock,options,reason,note);
 return guide??note.noNumberGuide??null;
}
function loadGuideCore(ledger,exerciseId,targetDate,targetBlock,{readiness='G',measureAmberReturn=null}={},reason=null,note={}){
 if(readiness!=='G'||targetBlock?.id!==exerciseId||learningOn(ledger,exerciseId,targetDate))return null;
 const before=oldLoad(ledger,exerciseId),day=adaptiveDay(ledger,targetDate),selected=day.session,target=selected?.blocks.find(b=>b.id===exerciseId);
 const recovery=selected?.phase==='recovery';
 // a normal week's lift is on double progression; the same lift in a planned recovery week is on hold
 if(!target||target.unloaded||!['strength','accessory'].includes(target.kind)||target.progression!==(recovery?'hold':'double-progression')||target.effort?.method!=='rir'||!Array.isArray(target.reps))return null;
 const signature=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null,b.progression,b.coarseBridge??false,b.fixedDumbbellBridge??false]);
 const identity=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.unilateral??false,b.unloaded??false]);
 if(signature(target)!==signature(targetBlock))return null;   // only for the planned dose, never an eased version of it
 const current=ledger.sessions[selected.id];
 if(current&&(current.status==='stopped'||current.readiness!=='G'||current.dose.actualDose!=='normal'))return null;
 if(current&&Object.values(current.sets||{}).some(x=>x.exerciseId===exerciseId&&(!x.completed||x.reps<target.reps[0]||!Number.isFinite(x.rir)||x.rir<target.effort.min)))return null;
 const calibrate={kind:'calibrate',reps:[...target.reps],reserve:[target.effort.min,target.effort.max]};
 const records=Object.values(ledger.sessions).filter(r=>r.date<targetDate&&!before(r.date));
 if(!records.some(r=>r.dose.blocks.some(b=>b.id===exerciseId)||r.practice&&Object.hasOwn(r.practice,exerciseId)))return reason==='first-record'||recovery?calibrate:null;
 if(reason==='first-record'&&!recovery)return calibrate;
 if(!recovery&&!['missing-log','reduced-or-incomplete','planned-recovery','different-dose','unsuccessful-different-dose'].includes(reason))return null;
 const samePlan=r=>r?.plan?.id===day.plan?.id&&r.plan.version===day.plan.version&&r.plan.effective===day.plan.effective&&JSON.stringify(r.plan.coachSource??null)===JSON.stringify(day.plan.coachSource??null);
 const barrier=r=>r.readiness==='R'||r.readiness==='ill'||r.dose.actualDose==='hold'||!!r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason);
 const byDate=new Map(Object.values(ledger.sessions).filter(r=>r.date<targetDate).map(r=>[r.date,r]));
 let gaps=0,eased=0,missedNormal=0,amberDone=0,amberOther=0;const otherClean=[];
 // Round 5. For the amber-day return, EVERY day in between is read, not only the days with this lift: a scheduled
 // session of any kind left unlogged, any other session eased, cut short or left open, and any day or record that
 // belongs to another plan or version. A day with nothing scheduled and nothing logged is rest, and is fine.
 let anyMissed=0,anyNotNormal=0,anyShort=0,planChanged=false;
 // (round 6) scheduled normal-week sessions of ANY kind left unlogged since the benchmark, this lift's own included:
 // the plain repeat is held to the same cap as the older rule. A missed recovery-week session is rest and is not counted.
 let anyMissedNormal=0;
 // (round 6) any other logged session that was not finished (cut short, or begun and never closed)
 let anyUnfinished=0;
 // (round 6) any other logged session that was FINISHED but not done in full, whatever its dose (normal or eased): a
 // set short of its reps or reserve, an effort or a weight not logged, timed work short
 let anyNotInFull=0;
 // (round 6) the lowest weight of any clean exposure of this lift that is more recent than the benchmark the recovery-week ceiling is built on
 let recentLow=Infinity;
 // OWNER'S DECISION A (1 January 2027): the amber days on this lift since the benchmark on which every set the eased dose
 // prescribed for the lift was done at one weight, and the lowest of those weights. It caps a recovery-week ceiling.
 // (review of the decision, 1 January 2027) "A valid amber record" is held to the same standard as the amber return: the
 // scheduled session of this plan and version, with the WHOLE eased session done as prescribed, and this same lift
 // (never a variation) in it. It may be the eased version of either prescription of the lift: the ceiling is built
 // on the clean session, as before, and an amber day can only LOWER it.
 let amberCapDays=0,amberLow=Infinity;
 // (the limit's third part) sessions of the lift cut short for time or tiredness after the lift was finished in full
 let stopCapDays=0;const stopRows=[];
 // (the three limits) days since anything at all was last logged. At seven or more the daily check already asks the
 // athlete whether they are starting back after a break (daysSinceRecordedTraining, the same reading): that question
 // comes first, and no limit is shown.
 let sinceTrained=null;
 for(let offset=1;offset<=14;offset++){
  const d=new Date(targetDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-offset);const date=d.toISOString().slice(0,10);if(before(date))return null;
  const r=byDate.get(date)??null;let past=null;try{past=adaptiveDay(ledger,date);}catch{past=null;}
  if(r&&barrier(r))return null;
  if(r&&sinceTrained===null&&(Object.values(r.sets||{}).some(x=>x.completed)||Object.values(r.blocks||{}).some(x=>x.completed||Object.values(x.intervals||{}).some(i=>i.completed))))sinceTrained=offset;
  if(!past||!samePlan({plan:past.plan})||r&&!samePlan(r))planChanged=true;
  if(r&&(!past?.session||r.id!==past.session.id||!savedDoseIsThePrescribedOne(ledger,r)))planChanged=true;   // (round 6) a record that is not that day's scheduled session, or whose saved dose is not the one the plan prescribes
  if(r&&r.status!=='completed')anyUnfinished++;
  if(r&&r.status==='completed'&&!sessionMetInFull(r))anyNotInFull++;
  if(past?.session&&!r){anyMissed++;if(past.session.phase!=='recovery')anyMissedNormal++;}
  if(r&&(r.status!=='completed'||r.readiness!=='G'||r.dose.actualDose!=='normal'))anyNotNormal++;   // the amber day itself is one
  else if(r&&!sessionMetInFull(r))anyShort++;   // (round 6) finished, green and at the normal dose, but not done in full: a set, a weight, an effort or timed work fell short. The benchmark's own session is read here too.
  const pb=past?.session?.blocks.find(b=>b.id===exerciseId),rb=r?.dose.blocks.find(b=>b.id===exerciseId);
  if(!pb&&!rb)continue;
  if(!r){gaps++;if(past.session.phase!=='recovery')missedNormal++;continue;}   // due and not logged: a missed recovery-week session is rest, a missed normal one is counted
  if(!rb){gaps++;eased++;continue;}                // logged on an eased day that dropped the lift
  if(identity(rb)!==identity(target))return null;  // another variation: nothing carries over
  const rows=Object.values(r.sets||{}).filter(x=>x.exerciseId===exerciseId).sort((x,y)=>x.index-y.index);
  // one set of this lift left unfinished, short of its reps or its reserve, or logged without a weight or an effort: no number
  if(!Array.isArray(rb.reps)||rb.effort?.method!=='rir'||rows.some(x=>!x.completed||!Number.isInteger(x.reps)||x.reps<rb.reps[0]||!Number.isFinite(x.weight)||x.weight<=0||!Number.isFinite(x.rir)||x.rir<rb.effort.min))return null;
  if(r.readiness!=='G'||r.dose.actualDose!=='normal'||r.status!=='completed'){gaps++;eased++;   // an eased day, or one cut short for time or tiredness
   // an amber day, the scheduled session of this same plan and version, on which the whole eased session was done as
   // prescribed (every lift, not only this one), with this lift at one weight throughout
   if(r.readiness==='Y'&&r.dose.actualDose==='reduced'&&samePlan(r)&&past?.session&&r.id===past.session.id&&sessionMetInFull(r)&&rows.length===rb.sets&&rows.every((x,i)=>x.index===i&&x.weight===rows[0].weight)){amberDone++;if(!pb||signature(pb)!==signature(target))amberOther++;}
   // (owner's decision A) a FINISHED amber day, the scheduled session of this plan and version, with the whole eased
   // session done in full, on which the lift's own eased sets were all done at one weight. Its sets were checked just
   // above: every one completed, at its reps and its reserve or more, with a weight. (That the saved dose is the one
   // the plan prescribes is read for every day, in planChanged.)
   if(r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced'&&samePlan(r)&&past?.session&&r.id===past.session.id&&pb&&sessionMetInFull(r)&&rows.length===rb.sets&&rows.every((x,i)=>x.index===i&&x.weight===rows[0].weight)){amberCapDays++;amberLow=Math.min(amberLow,rows[0].weight);}
   // (owner's go-ahead, 1 January 2027, 14:51: the limit's third part) a green, normal-dose session, the scheduled one
   // of this plan and version, CUT SHORT FOR TIME OR TIREDNESS AFTER THIS LIFT WAS FINISHED: every set the plan
   // prescribed for the lift is logged, at one weight. (Its sets were checked just above: completed, at their reps
   // and reserve or more. A stop for pain, illness or an unnamed reason ended the walk at the top of the loop.)
   if(r.status==='stopped'&&['time','fatigue'].includes(r.stopReason)&&r.readiness==='G'&&r.dose.actualDose==='normal'&&samePlan(r)&&past?.session&&r.id===past.session.id&&pb&&rows.length===rb.sets&&rows.every((x,i)=>x.index===i&&x.weight===rows[0].weight)){stopCapDays++;stopRows.push(rows);}
   continue;}
  if(r.dose.phase==='recovery'){gaps++;recentLow=Math.min(recentLow,...rows.map(x=>x.weight));continue;}  // clean recovery-week work is the plan's own rest: never the benchmark, and not eased work
  // a clean, complete, normal session of this lift, in this plan
  if(!samePlan(r)||rows.length!==rb.sets||rows.some((x,i)=>x.index!==i||x.weight!==rows[0].weight))return null;
  const done=Math.min(...rows.map(x=>x.reps)),was=rows[0].weight;
  if(was<GUIDE_MIN_KG)return null;
  if(recovery){
   // (round 6) No ceiling across a session of this lift that was cut short, across an eased day that dropped the lift,
   // or across eased work whose sets of the lift were not all done at one weight: the history does not support a
   // number there, and withholding is better than an unsupported ceiling. (A failed or unfinished set, pain, illness,
   // a red or held day have already ended it above.) The athlete is not left with nothing: the no-number guide is
   // shown instead (start light, add small steps, stop at the reserve prescribed).
   // OWNER'S DECISION A (1 January 2027): across AMBER days on the lift the ceiling is kept, and capped. It is the
   // lighter of a tenth under the clean weight and what was lifted on the amber day (the lowest, if there were two).
   // A cap protects more than a blank: the athlete is told a weight they have lifted, eased, since the benchmark.
   // It is an upper limit and not a target: the recovery week's own reps and reserve stand, and the screen says so.
   if(planChanged)return null;   // a record in between that cannot be trusted: nothing is built across it
   if(eased!==amberCapDays)return calibrate;
   // (review of 865e6a8) The amber cap does not also bridge a missed session of this same lift. The owner allowed a
   // missed session ELSEWHERE, and only for the same-weight repeat (decision B). So with an amber day AND a missed
   // normal-week session of the lift since the clean session, it is as it was before decision A: no ceiling, and the
   // no-number guide stands in. (A missed session of the lift with NO amber day is rest, as it always was: the
   // ceiling stands. A missed recovery-week session is rest too and is not counted.)
   if(amberCapDays&&missedNormal)return calibrate;
   // its reps do not reach the recovery range: a heavy low-rep weight is never stretched to more reps. Look further back.
   // (If valid amber days lie nearer than this session and nothing older supports a ceiling, the no-number guide stands.)
   if(done<target.reps[0]){if(amberCapDays)note.noNumberGuide=calibrate;recentLow=Math.min(recentLow,was);continue;}
   // at least a tenth under the benchmark, never above a more recent clean exposure of the lift that was lower, and
   // never above the weight of an amber day on the lift since
   const kg=Math.min(under(was,GUIDE_RECOVERY_SHARE),recentLow,amberLow);
   return kg>0&&kg<was?{kind:'recovery-load',kg,targetReps:Math.min(target.reps[1],done),benchmarkDate:r.date,benchmarkKg:was,...(amberCapDays?{acrossAmberDays:amberCapDays}:{})}:null;
  }
  if(signature(rb)!==signature(target)){otherClean.push(rows);continue;}   // the same lift at another prescription, done clean: its weight is not borrowed
  // The prescription is the same in every part, so a new phase name on it changes nothing (the repeat across a clean
  // recovery week above allows the same). The session's role must match where the lift carries one.
  if(target.loadingIntent&&r.dose.kind!==selected.kind||!gaps)return null;
  // THE SAME WEIGHT BACK AFTER ONE AMBER DAY. Exactly one thing in between, and it is that amber day of today's own
  // prescription, done in full. Not if a newer clean session of the lift's other prescription is already ahead of this
  // repeat (a heavier weight for at least today's lowest reps, or this weight for more reps): going back would be a
  // step back, so nothing is said. The weight is the benchmark's own, never more.
  const training=sinceTrained!==null&&sinceTrained<LIMIT_NOT_AFTER_DAYS_WITH_NOTHING_LOGGED;   // for the three limits only
  const reps=Math.min(target.reps[1],done),isAhead=o=>{const kg=o[0].weight,least=Math.min(...o.map(x=>x.reps));return kg>was&&least>=target.reps[0]||kg===was&&Math.min(target.reps[1],least)>reps;},ahead=otherClean.some(isAhead);
  // (round 6) the plain repeat after rest is held to the same guard: no stale repeat when the athlete is already ahead.
  // To the cap: one missed session of the lift, and at most one more missed visit of any kind, can be rest; more than
  // that is not handed the weight back. And to what the records show: not across another session that was cut short
  // or left open, not across one that was finished but not done in full (the evidence for it is incomplete or
  // failed), and not across a record that is not the scheduled session of its day with the dose the plan prescribes.
  // (The screen then shows the reason and the last record, with no number.) An eased (amber) session on another day
  // that WAS done in full does not block this repeat: it is the same weight, never more, on a day cleared green.
  // THE LIMIT AFTER REST (owner's go-ahead, 1 January 2027, 14:51: the limit's second part). Only rest lies between
  // this clean session and today (missed sessions, the plan's own lighter week), inside 14 days, and the same-weight
  // repeat is withheld ONLY because more was missed than it allows: two or more sessions of the lift, or more than
  // REPEAT_MISSED_VISITS_CAP scheduled visits. The weight is then shown as the most to lift, not handed back as a
  // target. Every other condition of the plain repeat stands (not ahead, one plan, nothing cut short, left open or
  // finished but not done in full, every record trusted; pain, illness, a red or held day or a return ended the walk).
  if(!eased){
   if(ahead||planChanged||anyUnfinished||anyNotInFull)return null;
   if(missedNormal<=1&&anyMissedNormal<=REPEAT_MISSED_VISITS_CAP)return {kind:'return-repeat',kg:was,targetReps:reps,benchmarkDate:r.date,benchmarkKg:was,gaps};
   return training?{kind:'limit-after-rest',kg:was,targetReps:reps,benchmarkDate:r.date,benchmarkKg:was,missedSessionsOfTheLift:missedNormal,missedVisits:anyMissedNormal}:null;
  }
  // nothing else went wrong on ANY day in between: no session of any kind missed, no other session eased, cut short or
  // left open (the amber day is the one that is not normal), every other logged session done in full (round 6: the
  // benchmark's own session as well), every record that day's scheduled session, no change of plan
  // (owner's decision B) one other scheduled session left unlogged in between counts as rest. It cannot be a session of
  // this lift: the amber day is the lift's one gap (gaps===1), and a missed normal-week session of the lift is its own count.
  const onlyThatDay=gaps===1&&eased===1&&amberDone===1&&missedNormal===0&&anyMissed<=AMBER_RETURN_MISSED_VISITS&&anyNotNormal===1&&anyShort===0&&!planChanged&&!ahead;
  if(onlyThatDay&&amberOther===0)return {kind:'return-repeat-amber',kg:was,targetReps:reps,benchmarkDate:r.date,benchmarkKg:was,gaps};
  // measure-only, the broader form: the same in every part, except that the amber day may have been the lift's other prescription
  if(measureAmberReturn==='any'&&onlyThatDay)return {kind:'return-repeat-amber',kg:was,targetReps:reps,benchmarkDate:r.date,benchmarkKg:was,gaps,measureOnly:true};
  // OWNER'S DECISION (1 January 2027, 13:18): A TOP WEIGHT AFTER EASED DAYS. Everything since this clean session, on
  // this lift, is an amber day that is a valid amber record (gaps===eased: no missed session of the lift and no
  // recovery-week exposure; eased===amberCapDays: every one of them valid). Every other day is held to the plain
  // repeat's standard, and to decision B's count of one unlogged session. The weight is this clean session's own.
  if(training&&eased>0&&eased===amberCapDays&&gaps===eased&&missedNormal===0&&anyMissed<=AMBER_RETURN_MISSED_VISITS&&!anyUnfinished&&!anyNotInFull&&!planChanged&&!ahead)
   return {kind:'limit-after-amber',kg:was,targetReps:reps,benchmarkDate:r.date,benchmarkKg:was,acrossAmberDays:amberCapDays};
  // THE LIMIT AFTER A SESSION CUT SHORT (the limit's third part). The same standard, where one or more of the
  // exposures since the clean session is a session cut short for time or tiredness AFTER this lift was finished in
  // full (the others, if any, valid amber days). Those stopped sessions are the only unfinished records allowed.
  // (With ONE such session and nothing else wrong the older rule's number is given first, and this is not reached.)
  // Not where the lift, finished in full in one of those stopped sessions, was already ahead of this clean session
  // (heavier for today's lowest reps or more, or this weight for more reps): going back would be a step back.
  if(training&&stopCapDays>0&&eased===amberCapDays+stopCapDays&&gaps===eased&&missedNormal===0&&anyMissed<=AMBER_RETURN_MISSED_VISITS&&anyUnfinished===stopCapDays&&!anyNotInFull&&!planChanged&&!ahead&&!stopRows.some(isAhead))
   return {kind:'limit-after-stop',kg:was,targetReps:reps,benchmarkDate:r.date,benchmarkKg:was,acrossStoppedSessions:stopCapDays,acrossAmberDays:amberCapDays};
  // THE LIMIT AFTER EASED WORK AND REST TOGETHER (owner's instruction, 1 January 2027, 22:10: the limit's fourth part).
  // Every eased exposure of the lift since the clean session is valid by the two standards just above (eased is
  // more than zero here, and equals the valid amber days plus the valid stopped sessions, so no eased day dropped the
  // lift or was left short). The two limits above were withheld for one reason only: REST lies in between as well.
  // That is a session of the lift left unlogged or the plan's lighter week (gaps is then more than eased), or more
  // other sessions left unlogged than decision B's one. Rest alone earns "limit-after-rest" and eased work alone
  // earns the limits above; the weight is the same clean session's own, inside the same 14 days, and it is shown as
  // the most to lift, never a target. Everything else is held to the same standard as the other three.
  if(training&&eased===amberCapDays+stopCapDays&&(gaps>eased||missedNormal>0||anyMissed>AMBER_RETURN_MISSED_VISITS)&&anyUnfinished===stopCapDays&&!anyNotInFull&&!planChanged&&!ahead&&!stopRows.some(isAhead))
   return {kind:'limit-after-eased-and-rest',kg:was,targetReps:reps,benchmarkDate:r.date,benchmarkKg:was,acrossAmberDays:amberCapDays,acrossStoppedSessions:stopCapDays,missedSessionsOfTheLift:missedNormal,missedVisits:anyMissedNormal};
  return null;
 }
 return null;
}
// Numeric progression API retains its fail-closed contract, including
// null on first/recovery/reduced/unconfirmed histories. No historical load
// is guessed. The workout UI can give explicit context-only advice below.
export function adaptiveProgression(ledger,exerciseId,targetDate,targetBlock,options={}){
 return progressionEvidence(ledger,exerciseId,targetDate,targetBlock,options).suggestion;
}
export function adaptiveProgressionAdvice(ledger,exerciseId,targetDate,targetBlock,options={}){
 const result=progressionEvidence(ledger,exerciseId,targetDate,targetBlock,options);
 if(result.suggestion)return {suggestion:result.suggestion,benchmarkDate:result.benchmarkDate,context:null};
 // No context-only load escalation and no recommendation on hold/power/
 // reduced days. First-time setup is distinct from historical advice.
 const context=targetBlock?.unloaded&&result.reason==='first-record'?'first-bodyweight':result.reason;
 // A guide rides beside the context and is never a suggestion: adaptiveProgression above still answers null.
 let guide=null;try{guide=loadGuide(ledger,exerciseId,targetDate,targetBlock,options,result.reason);}catch{guide=null;}
 return {suggestion:null,benchmarkDate:null,context,...(guide?{guide}:{})};
}

// Show the last actual record separately from progression. Partial and
// reduced work may be useful context but never becomes a normal-dose benchmark.
export function adaptivePreviousContext(ledger,exerciseId,targetDate){
 requireDate(targetDate);
 if(learningOn(ledger,exerciseId,targetDate))return null;
 const before=oldLoad(ledger,exerciseId);
 const r=Object.values(ledger.sessions).filter(x=>x.date<targetDate&&!before(x.date)&&Object.values(x.sets||{}).some(s=>s.exerciseId===exerciseId&&s.completed)).sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(!r)return null;
 const b=r.dose.blocks.find(b=>b.id===exerciseId);
 return {date:r.date,status:r.status,dose:r.dose.actualDose,variant:b?.variant??null,library:b?.library??null,sets:Object.values(r.sets).filter(s=>s.exerciseId===exerciseId&&s.completed).sort((a,b)=>a.index-b.index).map(clone)};
}

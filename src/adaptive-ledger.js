// Development-only ledger. Keep original prescriptions and completed dose
// snapshots; never regenerate a past session from today's preferences.
import {adaptiveActiveFrom,adaptivePlanForDate,adaptivePlanIdentity} from './adaptive-plan-identity.js';
import {createAdaptivePrescription,doseForReadiness,suggestProgress} from './adaptive-prescription.js';
import {learningOn,oldLoad} from './adaptive-learning.js';
import {loadStepKey} from './adaptive-load-steps.js';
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
   for(let offset=1;offset<=14;offset++){
    const d=new Date(targetDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-offset);const date=d.toISOString().slice(0,10);if(before(date))break;
    const p=scheduled.get(date),r=priorByDate.get(date),pb=p?.blocks.find(b=>b.id===exerciseId),rb=r?.dose.blocks.find(b=>b.id===exerciseId);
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
     if(interruption&&actual.every((x,i)=>x.index===i)&&otherRecordedRows.every(x=>x.weight>=actual[0].weight||interruption==='amber')){
      return {suggestion:{kind:'repeat-interruption',kg:actual[0].weight,targetReps:reps},reason:null,benchmarkDate:r.date};
     }
     break;
    }
    // The interruption must be one scheduled instance of this exact dose.
    if(interruption||signature(pb)!==signature(target))break;
    if(!r){interruption='missed';continue;}
    const amber=r.status==='completed'&&r.readiness==='Y'&&r.dose.actualDose==='reduced';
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
//                  and interval. Nothing else in between: no missed session of this lift, no other eased day, no
//                  recovery week. Never if a newer clean session of the lift's other prescription is already ahead
//                  of this repeat. The weight is the last clean weight, never more, and no more reps than were done.
//                  (The broader form, where the amber day was the lift's OTHER prescription, is MEASURE-ONLY:
//                  options.measureAmberReturn==='any'. Only a measuring script sets it. The app never does.)
//   recovery-load  the lift in a planned recovery week. A ceiling a tenth under the last clean, complete session of
//                  this lift, and only when that session's reps already reach the recovery week's range. The recovery
//                  week's own sets and reserve stand.
//   calibrate      the first time a loaded lift is done. No weight at all: today's reps and reserve, and a way to find it.
// Never on an amber, red or held day. Never across pain, illness, a red or held day, or a return after a break. Never
// after an unfinished or failed set of this lift. Never from another lift, variation, plan or phase. Never from a
// record more than 14 days old. In a recovery week the last heavy weight is never handed back unchanged: the ceiling
// is always below it. After eased or unfinished work the app hands back nothing, with
// one exception: the single amber day done in full, described above.
export const GUIDE_RECOVERY_SHARE=0.9,GUIDE_MIN_KG=5;
// Every prescribed part of a recorded session was done as prescribed. A finished session already has every set ticked;
// this also asks that every set of EVERY lift reached its lowest reps and, where the lift has a reserve target, its
// reserve; that every hold and carry reached its time or distance; that every timed block was logged complete and
// every interval met its work and rest. A lift practised instead of trained means the sets were not done.
export const sessionMetInFull=r=>!!r&&r.status==='completed'&&!r.stopReason&&!(r.practice&&Object.keys(r.practice).length)&&Array.isArray(r.dose?.blocks)&&r.dose.blocks.every(b=>{
 if(b.sets){
  const rows=Object.values(r.sets||{}).filter(x=>x.exerciseId===b.id).sort((x,y)=>x.index-y.index);
  return rows.length===b.sets&&rows.every((x,i)=>x.index===i&&x.completed===true&&(!Array.isArray(b.reps)||Number.isInteger(x.reps)&&x.reps>=b.reps[0])&&(b.effort?.method!=='rir'||Number.isFinite(x.rir)&&x.rir>=b.effort.min)&&(!b.holdSeconds||Number.isFinite(x.seconds)&&x.seconds>=b.holdSeconds)&&(!b.distanceM||Number.isFinite(x.distanceM)&&x.distanceM>=b.distanceM));
 }
 const done=r.blocks?.[b.id];return done?.completed===true&&(!b.intervals||done.metPrescription===true);
});
const under=(kg,share)=>Math.floor(kg*share*2+1e-9)/2;   // rounded DOWN to the half kilo
function loadGuide(ledger,exerciseId,targetDate,targetBlock,{readiness='G',measureAmberReturn=null}={},reason=null){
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
 for(let offset=1;offset<=14;offset++){
  const d=new Date(targetDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-offset);const date=d.toISOString().slice(0,10);if(before(date))return null;
  const r=byDate.get(date)??null;let past=null;try{past=adaptiveDay(ledger,date);}catch{past=null;}
  if(r&&barrier(r))return null;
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
   continue;}
  if(r.dose.phase==='recovery'){gaps++;continue;}  // clean recovery-week work is the plan's own rest: never the benchmark, and not eased work
  // a clean, complete, normal session of this lift, in this plan
  if(!samePlan(r)||rows.length!==rb.sets||rows.some((x,i)=>x.index!==i||x.weight!==rows[0].weight))return null;
  const done=Math.min(...rows.map(x=>x.reps)),was=rows[0].weight;
  if(was<GUIDE_MIN_KG)return null;
  if(recovery){
   if(done<target.reps[0])continue;                // its reps do not reach the recovery range: a heavy low-rep weight is never stretched to more reps. Look further back.
   const kg=under(was,GUIDE_RECOVERY_SHARE);
   return kg>0&&kg<was?{kind:'recovery-load',kg,targetReps:Math.min(target.reps[1],done),benchmarkDate:r.date,benchmarkKg:was}:null;
  }
  if(signature(rb)!==signature(target)){otherClean.push(rows);continue;}   // the same lift at another prescription, done clean: its weight is not borrowed
  // The prescription is the same in every part, so a new phase name on it changes nothing (the repeat across a clean
  // recovery week above allows the same). The session's role must match where the lift carries one.
  if(target.loadingIntent&&r.dose.kind!==selected.kind||!gaps)return null;
  if(!eased&&missedNormal<=1)return {kind:'return-repeat',kg:was,targetReps:Math.min(target.reps[1],done),benchmarkDate:r.date,benchmarkKg:was,gaps};
  // THE SAME WEIGHT BACK AFTER ONE AMBER DAY. Exactly one thing in between, and it is that amber day of today's own
  // prescription, done in full. Not if a newer clean session of the lift's other prescription is already ahead of this
  // repeat (a heavier weight for at least today's lowest reps, or this weight for more reps): going back would be a
  // step back, so nothing is said. The weight is the benchmark's own, never more.
  const reps=Math.min(target.reps[1],done),ahead=otherClean.some(o=>{const kg=o[0].weight,least=Math.min(...o.map(x=>x.reps));return kg>was&&least>=target.reps[0]||kg===was&&Math.min(target.reps[1],least)>reps;});
  if(gaps===1&&eased===1&&amberDone===1&&amberOther===0&&missedNormal===0&&!ahead)return {kind:'return-repeat-amber',kg:was,targetReps:reps,benchmarkDate:r.date,benchmarkKg:was,gaps};
  // measure-only, the broader form: the amber day may have been the lift's other prescription
  if(measureAmberReturn==='any'&&eased===1&&amberDone===1&&missedNormal===0&&!ahead)return {kind:'return-repeat-amber',kg:was,targetReps:reps,benchmarkDate:r.date,benchmarkKg:was,gaps,measureOnly:true};
  return null;
 }
 return null;
}
// Numeric progression API retains its fail-closed contract, including
// null on first/recovery/reduced/unconfirmed histories. No historical load
// is guessed. The workout UI can give explicit context-only advice below.
// MEASURE ONLY (Cycle 10, round 4, on the candidate B measuring branch). THE APP NEVER GIVES THIS.
// Candidate B's gated low-rep lift (some experience, technique confirmed, four to six reps with four or more in reserve)
// is held: its weight never moves, and that was measured to cost progress. This is one conservative way to let it move,
// for a measuring script to try: options.measureGatedStep = how many exposures in a row it takes (2, 3 or 4).
//   One small step up, and only when the LAST N exposures of this exact prescription, in this plan and version, were
//   each: the scheduled session, on a green day, at the normal dose, the WHOLE session done as prescribed, every set of
//   this lift at one and the same weight across all N, at its lowest reps or more, with its reserve (four) or more.
//   Nothing wrong in between on any day: no pain, illness, red or held day, no return after a break; no session with
//   this lift missed, eased, cut short or with a failed set. Clean recovery-week work and clean work at the lift's
//   other prescription neither count nor break the run. Green today. The step is the athlete's own smallest plate step
//   and never more than a twentieth of the weight; a fixed-load athlete gets none. After a step the count starts again.
// Reserve, rest, preparation, the technique gate and Rule B are exactly as candidate B has them.
function gatedStep(ledger,exerciseId,targetDate,targetBlock,{readiness='G',increment=null,fixedLoad=false,measureGatedStep=null}={}){
 const need=measureGatedStep;if(![2,3,4].includes(need))return null;
 if(readiness!=='G'||fixedLoad||!(increment>0)||targetBlock?.id!==exerciseId||learningOn(ledger,exerciseId,targetDate))return null;
 const before=oldLoad(ledger,exerciseId),day=adaptiveDay(ledger,targetDate),selected=day.session,target=selected?.blocks.find(b=>b.id===exerciseId);
 if(!target||selected.phase==='recovery'||target.loadingIntent!=='primary-strength'||target.progression!=='hold'||target.effort?.method!=='rir'||!Array.isArray(target.reps)||target.reps[0]<4||target.effort.min<4||target.unloaded)return null;
 const signature=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null,b.progression]);
 if(signature(target)!==signature(targetBlock))return null;
 const current=ledger.sessions[selected.id];
 if(current&&(current.status==='stopped'||current.readiness!=='G'||current.dose.actualDose!=='normal'))return null;
 if(current&&Object.values(current.sets||{}).some(x=>x.exerciseId===exerciseId&&(!x.completed||x.reps<target.reps[0]||!Number.isFinite(x.rir)||x.rir<target.effort.min)))return null;
 const samePlan=r=>r?.plan?.id===day.plan?.id&&r.plan.version===day.plan.version&&r.plan.effective===day.plan.effective&&JSON.stringify(r.plan.coachSource??null)===JSON.stringify(day.plan.coachSource??null);
 const barrier=r=>r.readiness==='R'||r.readiness==='ill'||r.dose.actualDose==='hold'||!!r.dose.returningAfterBreak||['pain','illness','other'].includes(r.stopReason);
 const byDate=new Map(Object.values(ledger.sessions).filter(r=>r.date<targetDate).map(r=>[r.date,r]));
 let count=0,kg=null,newest=null;
 for(let offset=1;offset<=42;offset++){
  const d=new Date(targetDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-offset);const date=d.toISOString().slice(0,10);if(before(date))return null;
  const r=byDate.get(date)??null;let past=null;try{past=adaptiveDay(ledger,date);}catch{past=null;}
  if(r&&barrier(r))return null;
  const pb=past?.session?.blocks.find(b=>b.id===exerciseId),rb=r?.dose.blocks.find(b=>b.id===exerciseId);
  if(!pb&&!rb)continue;
  if(!r||!rb)return null;                                   // a session with this lift missed, or an eased day that dropped it
  if(!samePlan(r)||r.status!=='completed'||r.readiness!=='G'||r.dose.actualDose!=='normal')return null;   // eased or cut short
  const rows=Object.values(r.sets||{}).filter(x=>x.exerciseId===exerciseId).sort((x,y)=>x.index-y.index);
  if(!Array.isArray(rb.reps)||rb.effort?.method!=='rir'||rows.length!==rb.sets||rows.some((x,i)=>x.index!==i||!x.completed||!Number.isInteger(x.reps)||x.reps<rb.reps[0]||!Number.isFinite(x.weight)||x.weight<=0||!Number.isFinite(x.rir)||x.rir<rb.effort.min))return null;
  if(r.dose.phase==='recovery'||signature(rb)!==signature(target))continue;   // clean, but not an exposure of this prescription
  if(r.id!==past?.session?.id||r.dose.kind!==selected.kind||!sessionMetInFull(r)||rows.some(x=>x.weight!==rows[0].weight))return null;
  if(kg===null){kg=rows[0].weight;newest=r.date;}else if(rows[0].weight!==kg)return null;   // all of them at one weight
  if(++count===need)return kg>=20&&increment/kg<=0.05+1e-9?{kind:'gated-step',kg:kg+increment,from:kg,exposures:need,benchmarkDate:newest,measureOnly:true}:null;
 }
 return null;
}
export function adaptiveProgression(ledger,exerciseId,targetDate,targetBlock,options={}){
 return progressionEvidence(ledger,exerciseId,targetDate,targetBlock,options).suggestion??gatedStep(ledger,exerciseId,targetDate,targetBlock,options);
}
export function adaptiveProgressionAdvice(ledger,exerciseId,targetDate,targetBlock,options={}){
 const result=progressionEvidence(ledger,exerciseId,targetDate,targetBlock,options);
 if(result.suggestion)return {suggestion:result.suggestion,benchmarkDate:result.benchmarkDate,context:null};
 const step=gatedStep(ledger,exerciseId,targetDate,targetBlock,options);   // measure-only: null unless a measuring script asks
 if(step)return {suggestion:step,benchmarkDate:step.benchmarkDate,context:null};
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

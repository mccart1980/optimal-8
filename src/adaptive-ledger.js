// Development-only ledger. Keep original prescriptions and completed dose
// snapshots; never regenerate a past session from today's preferences.
import {adaptiveActiveFrom,adaptivePlanForDate,adaptivePlanIdentity} from './adaptive-plan-identity.js';
import {createAdaptivePrescription,doseForReadiness,suggestProgress} from './adaptive-prescription.js';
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
 if(readiness!=='G'||targetBlock?.id!==exerciseId)return {suggestion:null,reason:null};
 const day=adaptiveDay(ledger,targetDate),selected=day.session,target=selected?.blocks.find(b=>b.id===exerciseId);
 if(!target||selected.phase==='recovery'||!['double-progression','quality-only'].includes(targetBlock.progression)||targetBlock.progression==='quality-only'&&!targetBlock.unloaded)return {suggestion:null,reason:null};
 const signature=b=>JSON.stringify([b.id,b.variant??null,b.kind,b.sets,b.reps??null,b.restSeconds,b.effort,b.unilateral??false,b.unloaded??false,b.loadingIntent??null,b.progression,b.coarseBridge??false,b.fixedDumbbellBridge??false]);
 if(signature(target)!==signature(targetBlock))return {suggestion:null,reason:null};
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
 const recent=[...dates.entries()].sort((a,b)=>b[0].localeCompare(a[0]));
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
 if(!last){
  // A new programme/phase or a planned recovery week is not permission to
  // progress. An exact, recent, successful normal record can support only
  // a repeat. Walk the actual effective calendar, including the old plan,
  // so neither an abandoned future schedule nor an unlogged old session
  // can silently become a clean bridge.
  if(!target.unloaded&&target.progression==='double-progression'&&['different-plan','phase-change','different-dose','reduced-or-incomplete','unsuccessful-different-dose'].includes(reason)){
   const sameLineage=p=>p?.id===day.plan.id&&JSON.stringify(p.coachSource??null)===JSON.stringify(day.plan.coachSource??null);
   const priorByDate=new Map(records.map(r=>[r.date,r]));
   const complete=(r,b)=>{const actual=rows(r);return r.status==='completed'&&r.readiness==='G'&&r.dose.actualDose==='normal'&&b&&Array.isArray(b.reps)&&b.effort?.method==='rir'&&actual.length===b.sets&&actual.every((x,i)=>x.index===i&&x.completed&&Number.isInteger(x.reps)&&x.reps>=b.reps[0]&&Number.isFinite(x.weight)&&x.weight>0&&x.weight===actual[0].weight&&Number.isFinite(x.rir)&&x.rir>=b.effort.min);};
   let plannedRecovery=false;
   for(let offset=1;offset<=14;offset++){
    const d=new Date(targetDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-offset);const date=d.toISOString().slice(0,10);
    const past=adaptiveDay(ledger,date),r=priorByDate.get(date),pb=past.session?.blocks.find(b=>b.id===exerciseId),rb=r?.dose.blocks.find(b=>b.id===exerciseId);
    if(!pb&&!rb)continue;
    if(!pb||!rb||!sameLineage(past.plan)||!r||JSON.stringify(r.plan)!==JSON.stringify(past.plan)||r.dose.phase!==past.session.phase||r.dose.kind!==past.session.kind||signature(pb)!==signature(rb)||!same(rb)||!complete(r,rb))break;
    if(past.session.phase==='recovery'){plannedRecovery=true;continue;}
    const actual=rows(r),changed=plannedRecovery||!samePlan(r)||r.dose.phase!==selected.phase||r.dose.kind!==selected.kind;
    // Do not translate different prescriptions, failure, set-specific
    // reps or extra bridge reps into a uniform target. No escalation.
    if(changed&&signature(rb)===signature(target)&&actual.every(x=>x.reps===actual[0].reps&&x.reps<=target.reps[1]))return {suggestion:{kind:'repeat-boundary',kg:actual[0].weight,targetReps:actual[0].reps},reason:null,benchmarkDate:r.date};
    break;
   }
   if(plannedRecovery&&reason==='reduced-or-incomplete')reason='planned-recovery';
  }
  return {suggestion:null,reason};
 }
 const suggestion=suggestProgress(targetBlock,rows(last),{readiness,increment,fixedLoad,previousHistory:earlier?rows(earlier):null});
 return {suggestion,reason:suggestion?null:'unconfirmed-sets',benchmarkDate:last.date};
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
 return {suggestion:null,benchmarkDate:null,context:targetBlock?.unloaded&&result.reason==='first-record'?'first-bodyweight':result.reason};
}

// Show the last actual record separately from progression. Partial and
// reduced work may be useful context but never becomes a normal-dose benchmark.
export function adaptivePreviousContext(ledger,exerciseId,targetDate){
 requireDate(targetDate);
 const r=Object.values(ledger.sessions).filter(x=>x.date<targetDate&&Object.values(x.sets||{}).some(s=>s.exerciseId===exerciseId&&s.completed)).sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(!r)return null;
 return {date:r.date,status:r.status,dose:r.dose.actualDose,sets:Object.values(r.sets).filter(s=>s.exerciseId===exerciseId&&s.completed).sort((a,b)=>a.index-b.index).map(clone)};
}
